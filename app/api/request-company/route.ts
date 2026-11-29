import { NextRequest, NextResponse } from 'next/server'
import { addContact, emailConfigured, requestAck, requestNotice, REQUESTS_INBOX, sendEmail } from '@/lib/email'
import { getAllArticles } from '@/lib/articles'
import { onePerCompany } from '@/lib/financials'
import { alertsConfigured, follow } from '@/lib/alerts'

// A reader asks for a company we have not covered. If we have, say where it
// is; otherwise email the request to the editor (reply goes to the reader)
// and send the reader one confirmation. Newsletter only if they ticked it.
export async function POST(request: NextRequest) {
  let body: { company?: string; email?: string; subscribe?: boolean; website?: string; page?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  // Honeypot: people never see this field; form-filling bots do.
  if (body.website) return NextResponse.json({ ok: true })

  const company = String(body.company ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim()
  const email = String(body.email ?? '').trim().toLowerCase()
  const page = String(body.page ?? '').slice(0, 200)
  if (company.length < 2 || company.length > 80) {
    return NextResponse.json({ error: 'Enter the company name (2 to 80 characters).' }, { status: 400 })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    return NextResponse.json({ error: 'That does not look like an email address.' }, { status: 400 })
  }

  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const hit = onePerCompany(getAllArticles()).find((a) => norm(a.company) === norm(company))
  if (hit) return NextResponse.json({ covered: { slug: hit.slug, company: hit.company } })

  if (!emailConfigured()) {
    console.error('[request-company] email not configured')
    return NextResponse.json({ error: 'Requests are unavailable right now. Please try again later.' }, { status: 503 })
  }

  const notice = await sendEmail(REQUESTS_INBOX, requestNotice({ company, email, subscribed: Boolean(body.subscribe), page }), { replyTo: email })
  if (!notice.ok) {
    console.error('[request-company] notice failed:', notice.status, JSON.stringify(notice.data))
    return NextResponse.json({ error: 'Your request did not go through. Please try again.' }, { status: 502 })
  }
  if (body.subscribe) {
    const added = await addContact(email)
    if (!added.ok) console.error('[request-company] contact failed:', added.status, JSON.stringify(added.data))
  }
  // The confirmation promises an email when the company is published: follow
  // it, so the daily job sends that email automatically.
  if (alertsConfigured()) {
    try {
      await follow(company, email)
    } catch (e) {
      console.error('[request-company] follow failed', e)
    }
  }
  const ack = await sendEmail(email, requestAck(company))
  if (!ack.ok) console.error('[request-company] ack failed:', ack.status, JSON.stringify(ack.data))

  return NextResponse.json({ ok: true })
}
