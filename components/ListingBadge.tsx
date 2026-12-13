import { getListing, badgeLabel, statusLine } from '@/lib/listings'

// A small chip on a company's card: "Listed" (solid), "IPO" or "IPO filed"
// (outline). Renders nothing for companies with no public IPO document.
// The full status sentence sits in the title and in screen-reader text.
export default function ListingBadge({
  company,
  ground = 'light',
  className = '',
}: {
  company: string
  ground?: 'light' | 'dark'
  className?: string
}) {
  const l = getListing(company)
  if (!l) return null
  const listed = l.stage === 'listed'
  const tone =
    ground === 'dark'
      ? listed
        ? 'bg-white text-black border-white'
        : 'bg-transparent text-white/85 border-white/40'
      : listed
        ? 'bg-black text-white border-black'
        : 'bg-white text-gray-700 border-gray-300'
  return (
    <span
      title={statusLine(l)}
      className={`relative inline-flex items-center gap-1.5 shrink-0 rounded-full border px-2 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wider leading-none whitespace-nowrap ${tone} ${className}`}
    >
      {listed && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-green-500" />}
      {badgeLabel(l)}
      <span className="sr-only">: {statusLine(l)}</span>
    </span>
  )
}
