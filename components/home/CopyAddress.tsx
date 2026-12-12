'use client'

import { useState } from 'react'

/** The MCP server address with a one-tap copy button (dark band). */
export default function CopyAddress({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    navigator.clipboard
      ?.writeText(value)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => {})
  }

  return (
    <div className="flex flex-col sm:flex-row items-stretch rounded-lg border border-white/20 bg-white/5 overflow-hidden">
      <code className="flex-1 min-w-0 px-4 py-3 font-mono text-[15px] text-white [overflow-wrap:anywhere] select-all sm:self-center">
        {value.replace(/\/mcp$/, '')}
        <wbr />
        {value.match(/\/mcp$/)?.[0]}
      </code>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 min-h-[44px] min-w-[84px] px-4 font-sans text-sm font-semibold bg-white text-black hover:bg-brand-red hover:text-white transition-colors"
      >
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  )
}
