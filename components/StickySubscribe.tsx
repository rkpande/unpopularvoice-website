'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// Phones only. Most readers arrive on a phone and never reach the sign-up at the
// foot of a long teardown. Once a reader is 40% through the article, a slim bar
// offers the next teardown; it hides when the real sign-up is on screen, and a
// dismissal is remembered on this device. It never covers the text: it sits in
// the bottom safe area and is one line tall.
const KEY = 'uv-sticky-subscribe-dismissed'

export default function StickySubscribe({ bodyId, targetId }: { bodyId: string; targetId: string }) {
  const [show, setShow] = useState(false)
  const [dismissed, setDismissed] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    try {
      setDismissed(window.localStorage.getItem(KEY) === '1')
    } catch {
      setDismissed(false)
    }
  }, [])

  useEffect(() => {
    if (dismissed) return
    const body = document.getElementById(bodyId)
    const target = document.getElementById(targetId)
    if (!body) return
    let targetVisible = false
    const io = target
      ? new IntersectionObserver(([e]) => {
          targetVisible = e.isIntersecting || e.boundingClientRect.top < 0
          onScroll()
        })
      : null
    if (io && target) io.observe(target)
    function onScroll() {
      const r = body!.getBoundingClientRect()
      const read = (window.innerHeight - r.top) / Math.max(r.height, 1)
      setShow(read > 0.4 && !targetVisible)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      io?.disconnect()
    }
  }, [dismissed, bodyId, targetId])

  if (dismissed || !mounted) return null

  function dismiss() {
    setDismissed(true)
    try {
      window.localStorage.setItem(KEY, '1')
    } catch {
      /* private mode: dismissal lasts this page only */
    }
  }

  function go() {
    const target = document.getElementById(targetId)
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => target?.querySelector('input')?.focus({ preventScroll: true }), 500)
  }

  // Rendered on <body> so no stacking context in the article can sit above it.
  return createPortal(
    <div
      aria-hidden={!show}
      className={`md:hidden fixed inset-x-0 bottom-0 z-50 bg-black border-t-2 border-brand-red transition-transform duration-300 ease-out ${
        show ? 'translate-y-0' : 'translate-y-full'
      }`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="flex items-center gap-2 px-4 py-2">
        <p className="flex-1 font-sans text-sm text-white leading-snug">Get the next teardown by email</p>
        <button
          type="button"
          onClick={go}
          tabIndex={show ? 0 : -1}
          className="min-h-[44px] px-4 rounded bg-brand-red text-white font-sans text-sm font-semibold"
        >
          Subscribe
        </button>
        <button
          type="button"
          onClick={dismiss}
          tabIndex={show ? 0 : -1}
          aria-label="Close"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-white/70 hover:text-white"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>,
    document.body,
  )
}
