'use client'

import { useId, useState } from 'react'
import Link from 'next/link'

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'done' }
  | { kind: 'covered'; slug: string; company: string }
  | { kind: 'error'; message: string }

// "Can't find your employer?" A reader names a company; if we cover it, we
// point them to it; if not, the request goes to the editor and the reader gets
// one confirmation email. The newsletter box is unticked: no one is
// subscribed without asking.
export default function RequestCompany({ initialCompany = '', compact = false }: { initialCompany?: string; compact?: boolean }) {
  const id = useId()
  const [company, setCompany] = useState(initialCompany)
  const [email, setEmail] = useState('')
  const [subscribe, setSubscribe] = useState(false)
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (state.kind === 'sending') return
    setState({ kind: 'sending' })
    try {
      const res = await fetch('/api/request-company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company, email, subscribe, website, page: window.location.pathname }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.covered) setState({ kind: 'covered', slug: data.covered.slug, company: data.covered.company })
      else if (res.ok) setState({ kind: 'done' })
      else setState({ kind: 'error', message: data.error || 'That did not go through. Please try again.' })
    } catch {
      setState({ kind: 'error', message: 'No connection. Check your network and try again.' })
    }
  }

  if (state.kind === 'done') {
    return (
      <div role="status" className="rounded-lg border border-gray-200 bg-white p-5">
        <p className="font-serif text-xl font-bold text-black">Request received.</p>
        <p className="mt-1 font-sans text-base text-gray-700 leading-relaxed">
          We read the most-requested companies first and will email you when {company.trim()}&apos;s teardown is published.
          A confirmation is on its way to {email}.
        </p>
      </div>
    )
  }
  if (state.kind === 'covered') {
    return (
      <div role="status" className="rounded-lg border border-gray-200 bg-white p-5">
        <p className="font-serif text-xl font-bold text-black">We already cover {state.company}.</p>
        <Link href={`/${state.slug}`} className="inline-flex items-center min-h-[44px] font-sans text-base font-semibold text-brand-red hover:underline">
          Read {state.company}&apos;s teardown <span aria-hidden="true">&nbsp;→</span>
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className={compact ? '' : 'rounded-lg border border-gray-200 bg-white p-5 sm:p-6'} noValidate={false}>
      {!compact && (
        <>
          <h3 className="font-serif text-2xl font-bold text-black leading-snug">Can&apos;t find your employer?</h3>
          <p className="mt-1 mb-4 font-sans text-base text-gray-700 leading-relaxed">
            Tell us the company. We read the most-requested ones first and email you when the teardown is out.
          </p>
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-co`} className="block font-sans text-sm font-semibold text-black mb-1">Company</label>
          <input
            id={`${id}-co`}
            required
            minLength={2}
            maxLength={80}
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="e.g. Swiggy"
            autoComplete="organization"
            className="w-full min-h-[48px] px-4 rounded border border-gray-300 bg-white font-sans text-base text-black placeholder:text-gray-500 focus:outline-none focus:border-black"
          />
        </div>
        <div>
          <label htmlFor={`${id}-em`} className="block font-sans text-sm font-semibold text-black mb-1">Your email</label>
          <input
            id={`${id}-em`}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="w-full min-h-[48px] px-4 rounded border border-gray-300 bg-white font-sans text-base text-black placeholder:text-gray-500 focus:outline-none focus:border-black"
          />
        </div>
      </div>
      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      <label className="mt-3 flex items-start gap-3 min-h-[44px] cursor-pointer">
        <input
          type="checkbox"
          checked={subscribe}
          onChange={(e) => setSubscribe(e.target.checked)}
          className="mt-1 w-5 h-5 accent-black shrink-0"
        />
        <span className="font-sans text-sm text-gray-700 leading-relaxed">Also email me new teardowns (one at a time, unsubscribe any time)</span>
      </label>
      <button
        type="submit"
        disabled={state.kind === 'sending'}
        className="mt-3 w-full sm:w-auto min-h-[48px] px-6 rounded bg-brand-red text-white font-sans text-base font-semibold hover:bg-red-800 transition-colors disabled:opacity-60"
      >
        {state.kind === 'sending' ? 'Sending…' : 'Request this company'}
      </button>
      {state.kind === 'error' && (
        <p role="alert" className="mt-2 font-sans text-sm text-red-600">{state.message}</p>
      )}
      <p className="mt-3 font-sans text-sm text-gray-500 leading-relaxed">
        We use your email only to tell you about this request{subscribe ? ' and to send new teardowns' : ''}. Some companies have no
        audited accounts we can get, so we cannot promise a date.
      </p>
    </form>
  )
}
