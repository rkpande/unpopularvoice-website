'use client'

import { useId, useState } from 'react'

// "Email me when there's a new teardown of X." One email per new piece on this
// company, nothing else; every alert email carries a one-click stop link.
export default function FollowCompany({ company }: { company: string }) {
  const id = useId()
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'already' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (state === 'sending') return
    setState('sending')
    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company, email, website }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) setState(data.already ? 'already' : 'done')
      else {
        setMessage(data.error || 'That did not go through. Please try again.')
        setState('error')
      }
    } catch {
      setMessage('No connection. Check your network and try again.')
      setState('error')
    }
  }

  if (state === 'done' || state === 'already') {
    return (
      <p role="status" className="mt-6 rounded-lg bg-gray-50 p-4 font-sans text-base text-black">
        {state === 'done'
          ? `You're following ${company}. A confirmation is on its way to ${email}.`
          : `You already follow ${company}. We'll email you when there's a new teardown.`}
      </p>
    )
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 rounded-lg bg-gray-50 p-4 sm:p-5">
      <p id={`${id}-h`} className="font-sans text-base font-semibold text-black">Follow {company}</p>
      <p className="mt-0.5 font-sans text-sm text-gray-600">One email when we publish a new teardown of {company}, usually when its next audited accounts are out.</p>
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <label htmlFor={`${id}-em`} className="sr-only">Your email</label>
        <input
          id={`${id}-em`}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="flex-1 min-h-[48px] px-4 rounded border border-gray-300 bg-white font-sans text-base text-black placeholder:text-gray-500 focus:outline-none focus:border-black"
        />
        <button
          type="submit"
          disabled={state === 'sending'}
          aria-describedby={`${id}-h`}
          className="min-h-[48px] px-6 rounded bg-black text-white font-sans text-base font-semibold hover:bg-gray-800 transition-colors whitespace-nowrap disabled:opacity-60"
        >
          {state === 'sending' ? 'Saving…' : `Follow ${company}`}
        </button>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {state === 'error' && <p role="alert" className="mt-2 font-sans text-sm text-red-600">{message}</p>}
    </form>
  )
}
