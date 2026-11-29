import { NextRequest, NextResponse } from 'next/server'
import { alertConfirmEmail, emailConfigured, sendEmail } from '@/lib/email'
import { alertsConfigured, follow, stopUrl } from '@/lib/alerts'

// Follow a company: one confirmation email now, then one email per new
// teardown of that company (sent by the daily newsletter job).
export async function POST(request: NextRequest) {
  let body: { company?: string; email?: string; website?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (body.website) return NextResponse.json({ ok: true }) // honeypot
  const company = String(body.company ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim()
  const email = String(body.email ?? '').trim().toLowerCase()
  if (company.length < 2 || company.length > 80) return NextResponse.json({ error: 'Missing company.' }, { status: 400 })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    return NextResponse.json({ error: 'That does not look like an email address.' }, { status: 400 })
  }
  if (!alertsConfigured() || !emailConfigured()) {
    console.error('[alerts] storage or email not configured')
    return NextResponse.json({ error: 'Alerts are unavailable right now. Please try again later.' }, { status: 503 })
  }
  try {
    const isNew = await follow(company, email)
    if (isNew) {
      const sent = await sendEmail(email, alertConfirmEmail(company, stopUrl(company, email)))
      if (!sent.ok) console.error('[alerts] confirm failed:', sent.status, JSON.stringify(sent.data))
    }
    return NextResponse.json({ ok: true, already: !isNew })
  } catch (e) {
    console.error('[alerts] store error', e)
    return NextResponse.json({ error: 'That did not go through. Please try again.' }, { status: 502 })
  }
}
