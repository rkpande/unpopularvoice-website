'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toneClass, toneFor, type EmployerDimension } from '@/lib/employerTone'
import RequestCompany from '@/components/RequestCompany'
import ListingBadge from '@/components/ListingBadge'

// One row of data per company, prepared on the server so the page ships only
// what the cards show.
export interface EmployerRow {
  slug: string
  company: string
  sector: string
  verdict: 'solid' | 'watch' | 'caution'
  summary: string
  notes: string
  ratings: [EmployerDimension, string, string][] // [key, label, value]
  bufferMonths: number | null // loss-making companies only
  profitable: boolean
}

const VERDICT = {
  solid: { label: 'Solid', group: 'Solid financial footing', dot: 'bg-green-500', bar: 'bg-green-500', chip: 'bg-green-50 border-green-200 text-green-700' },
  watch: { label: 'Watch', group: 'Worth asking questions', dot: 'bg-amber-400', bar: 'bg-amber-400', chip: 'bg-amber-50 border-amber-200 text-amber-700' },
  caution: { label: 'Caution', group: 'Financial risk flags', dot: 'bg-red-500', bar: 'bg-red-500', chip: 'bg-red-50 border-red-200 text-red-700' },
} as const

const PER_GROUP = 6

function Card({ row, selected, onToggle }: { row: EmployerRow; selected: boolean; onToggle: () => void }) {
  const v = VERDICT[row.verdict]
  return (
    <article className={`bg-white border rounded-lg overflow-hidden ${selected ? 'border-black ring-2 ring-black' : 'border-gray-200'}`}>
      <div className={`h-1 ${v.bar}`} />
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-serif text-black text-xl font-bold leading-snug">
            <Link href={`/${row.slug}`} className="hover:text-brand-red transition-colors">{row.company}</Link>
            <ListingBadge company={row.company} className="ml-2 align-middle" />
          </h3>
          <span className={`shrink-0 border rounded-full px-2.5 py-0.5 font-sans text-[11px] font-bold tracking-wider uppercase ${v.chip}`}>
            {v.label}
          </span>
        </div>
        <p className="font-sans text-sm text-gray-500 mt-0.5">{row.sector}</p>
        <p className="font-sans text-base text-gray-800 leading-relaxed mt-3">{row.summary}</p>
        {row.bufferMonths != null && (
          <p className={`mt-3 font-sans text-sm font-semibold ${row.bufferMonths < 12 ? 'text-red-600' : row.bufferMonths < 36 ? 'text-amber-700' : 'text-black'}`}>
            Net worth covers {row.bufferMonths >= 36 ? '3+ years' : `${row.bufferMonths} months`} of losses
          </p>
        )}
        <details className="group mt-3 border-t border-gray-100">
          <summary className="flex items-center justify-between min-h-[44px] cursor-pointer list-none font-sans text-sm font-semibold text-black [&::-webkit-details-marker]:hidden">
            Five ratings and why
            <span aria-hidden="true" className="text-gray-500 transition-transform group-open:rotate-45">+</span>
          </summary>
          <dl className="space-y-2 pb-3">
            {row.ratings.map(([key, label, value]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <dt className="font-sans text-sm text-gray-600">{label}</dt>
                <dd className={`border rounded-full px-2 py-0.5 font-sans text-[11px] font-bold tracking-wide uppercase ${toneClass[toneFor(key, value)]}`}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="font-sans text-sm text-gray-600 leading-relaxed pb-3">{row.notes}</p>
        </details>
        <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-1">
          <Link href={`/${row.slug}`} className="inline-flex items-center min-h-[44px] font-sans text-sm font-semibold text-brand-red hover:underline">
            Read the teardown <span aria-hidden="true">&nbsp;→</span>
          </Link>
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={selected}
            className={`min-h-[44px] px-4 rounded-full border font-sans text-sm font-semibold transition-colors ${
              selected ? 'bg-black text-white border-black' : 'text-black border-gray-300 hover:border-black'
            }`}
          >
            {selected ? 'Selected' : 'Compare'}
          </button>
        </div>
      </div>
    </article>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border font-sans text-sm font-semibold whitespace-nowrap transition-colors ${
        active ? 'bg-black text-white border-black' : 'bg-white text-black border-gray-300 hover:border-black'
      }`}
    >
      {children}
    </button>
  )
}

export default function EmployerSearchGrid({ rows, sectors }: { rows: EmployerRow[]; sectors: string[] }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [verdict, setVerdict] = useState<'all' | 'solid' | 'watch' | 'caution'>('all')
  const [sector, setSector] = useState('all')
  const [thin, setThin] = useState(false)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [compare, setCompare] = useState<string[]>([])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (!q || r.company.toLowerCase().includes(q) || r.sector.toLowerCase().includes(q)) &&
        (verdict === 'all' || r.verdict === verdict) &&
        (sector === 'all' || r.sector === sector) &&
        (!thin || (r.bufferMonths != null && r.bufferMonths < 12)),
    )
  }, [rows, query, verdict, sector, thin])

  const filtering = query.trim() !== '' || verdict !== 'all' || sector !== 'all' || thin

  function toggle(slug: string) {
    setCompare((p) => (p.includes(slug) ? p.filter((s) => s !== slug) : [...p.slice(-1), slug]))
  }
  function clear() {
    setQuery('')
    setVerdict('all')
    setSector('all')
    setThin(false)
  }

  const grid = (items: EmployerRow[]) => (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((r) => (
        <Card key={r.slug} row={r} selected={compare.includes(r.slug)} onToggle={() => toggle(r.slug)} />
      ))}
    </div>
  )

  const picked = compare.map((s) => rows.find((r) => r.slug === s)).filter(Boolean) as EmployerRow[]

  return (
    <div>
      <label htmlFor="employer-search" className="sr-only">Search a company</label>
      <div className="relative">
        <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          id="employer-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${rows.length} companies, e.g. Zepto`}
          autoComplete="off"
          className="w-full min-h-[56px] pl-12 pr-4 font-sans text-base text-black placeholder:text-gray-500 bg-white border-2 border-gray-300 rounded-lg focus:outline-none focus:border-black"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {(['all', 'solid', 'watch', 'caution'] as const).map((k) => (
          <Chip key={k} active={verdict === k} onClick={() => setVerdict(k)}>
            {k !== 'all' && <span className={`w-2 h-2 rounded-full ${VERDICT[k].dot}`} aria-hidden="true" />}
            {k === 'all' ? 'All' : VERDICT[k].label}
          </Chip>
        ))}
        <Chip active={thin} onClick={() => setThin(!thin)}>Money lasts under a year</Chip>
        <label htmlFor="employer-sector" className="sr-only">Sector</label>
        <select
          id="employer-sector"
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          className="min-h-[44px] px-4 rounded-full border border-gray-300 bg-white font-sans text-sm font-semibold text-black focus:outline-none focus:border-black"
        >
          <option value="all">All sectors</option>
          {sectors.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="mt-8">
        {filtering ? (
          filtered.length === 0 ? (
            <div className="border border-dashed border-gray-300 rounded-lg p-5 sm:p-6">
              <p className="font-serif text-black text-2xl font-bold">
                {query.trim() ? <>We haven&apos;t read {query.trim()}&apos;s accounts yet.</> : 'No company matches.'}
              </p>
              {query.trim() ? (
                <>
                  <p className="mt-1 mb-4 font-sans text-base text-gray-700">Want us to? We read the most-requested companies first.</p>
                  <RequestCompany key={query.trim()} initialCompany={query.trim()} compact />
                </>
              ) : (
                <button type="button" onClick={clear} className="mt-2 inline-flex items-center min-h-[44px] font-sans font-semibold text-brand-red hover:underline">
                  Clear the filters
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="font-sans text-sm text-gray-600 mb-4" role="status">
                {filtered.length} {filtered.length === 1 ? 'company' : 'companies'}
              </p>
              {grid(filtered)}
            </>
          )
        ) : (
          <div className="space-y-12">
            {(['solid', 'watch', 'caution'] as const).map((k) => {
              const items = rows.filter((r) => r.verdict === k)
              if (items.length === 0) return null
              const shown = open[k] ? items : items.slice(0, PER_GROUP)
              return (
                <section key={k} aria-labelledby={`group-${k}`}>
                  <h2 id={`group-${k}`} className="flex items-center gap-3 font-serif text-black text-2xl font-bold mb-4">
                    <span className={`w-3 h-3 rounded-full ${VERDICT[k].dot}`} aria-hidden="true" />
                    {VERDICT[k].group}
                    <span className="font-sans text-base font-normal text-gray-500">{items.length}</span>
                  </h2>
                  {grid(shown)}
                  {items.length > PER_GROUP && !open[k] && (
                    <button
                      type="button"
                      onClick={() => setOpen((o) => ({ ...o, [k]: true }))}
                      className="mt-4 w-full min-h-[48px] rounded-lg border border-gray-300 font-sans text-sm font-semibold text-black hover:border-black"
                    >
                      Show all {items.length} ({VERDICT[k].label})
                    </button>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </div>

      {compare.length > 0 && (
        <div
          className="fixed inset-x-0 bottom-0 z-50 bg-black border-t-2 border-brand-red"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="max-w-5xl mx-auto flex items-center gap-3 px-4 py-2">
            <p className="flex-1 font-sans text-sm text-white leading-snug">
              {picked.map((p) => p.company).join(' vs ')}
              {compare.length === 1 && <span className="text-white/60"> · pick one more</span>}
            </p>
            {compare.length === 2 && (
              <button
                type="button"
                onClick={() => router.push(`/compare?a=${compare[0]}&b=${compare[1]}`)}
                className="min-h-[44px] px-4 rounded bg-brand-red text-white font-sans text-sm font-semibold"
              >
                Compare
              </button>
            )}
            <button
              type="button"
              onClick={() => setCompare([])}
              aria-label="Clear comparison"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-white/70 hover:text-white"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
