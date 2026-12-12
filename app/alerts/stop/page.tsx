import type { Metadata } from 'next'
import Link from 'next/link'
import { validLink } from '@/lib/email'
import { alertsConfigured, unfollow } from '@/lib/alerts'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Stop alerts', robots: { index: false, follow: false } }

// One-click "stop alerts" from an alert email. The link carries an HMAC of the
// company and address, so it only stops the alert it was sent for.
export default async function StopAlertPage(props: { searchParams: Promise<{ c?: string; e?: string; t?: string }> }) {
  const searchParams = await props.searchParams;
  const key = (searchParams.c || '').trim()
  const email = (searchParams.e || '').trim().toLowerCase()
  const valid = Boolean(key && email) && validLink('alert', `${key}:${email}`, searchParams.t || '')
  let done = false
  if (valid && alertsConfigured()) {
    try {
      await unfollow(key, email)
      done = true
    } catch (e) {
      console.error('[alerts/stop]', e)
    }
  }
  const [title, body] = !valid
    ? ['This link is not valid', 'The link may be incomplete. Use it exactly as it appears in the email.']
    : done
      ? ['Alerts stopped', 'You will not get further emails about this company. Your other alerts and newsletter settings are unchanged.']
      : ['Something went wrong', 'We could not update your alerts just now. Please open the link again in a few minutes.']
  return (
    <div className="bg-white">
      <div className="max-w-xl mx-auto px-4 sm:px-8 py-24">
        <div aria-hidden="true" className="w-10 h-1 bg-brand-red mb-8" />
        <h1 className="font-serif text-black text-4xl font-bold leading-tight mb-4">{title}</h1>
        <p className="font-sans text-gray-700 text-base leading-relaxed mb-8">{body}</p>
        <Link href="/articles" className="inline-flex items-center min-h-[44px] font-sans text-sm font-semibold text-black underline underline-offset-4">
          Browse the teardowns
        </Link>
      </div>
    </div>
  )
}
