'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { signTone, toneText } from '@/lib/tone'
import ListingBadge from '@/components/ListingBadge'

export interface ScreenerRow {
  slug: string
  company: string
  sector: string
  period: string
  basis: string
  revenue: number | null
  growth: number | null
  pat: number | null
  margin: number | null
  netWorth: number | null
  buffer: number | null
}

type NumKey = 'revenue' | 'growth' | 'pat' | 'margin' | 'netWorth'
type Key = 'company' | NumKey
const COLS: [NumKey, string][] = [
  ['revenue', 'Revenue'],
  ['growth', 'Growth'],
  ['pat', 'Profit after tax'],
  ['margin', 'Net margin'],
  ['netWorth', 'Net worth'],
]

const cr = (v: number | null) =>
  v == null ? 'n/a' : `${v < 0 ? '-' : ''}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0 })} Cr`
const pct = (v: number | null, signed = false) => (v == null ? 'n/a' : `${signed && v > 0 ? '+' : ''}${v.toFixed(1)}%`)
const fmt = (k: NumKey, v: number | null) => (k === 'growth' ? pct(v, true) : k === 'margin' ? pct(v) : cr(v))
const tone = (k: NumKey, v: number | null) =>
  v == null ? 'text-gray-500' : k === 'pat' ? toneText[signTone(v, 'profit')] : k === 'growth' ? toneText[signTone(pct(v, true))] : toneText[signTone(fmt(k, v))]

export default function ScreenerGrid({ rows, sectors }: { rows: ScreenerRow[]; sectors: string[] }) {
  const [q, setQ] = useState('')
  const [sector, setSector] = useState('all')
  const [profit, setProfit] = useState<'all' | 'profit' | 'loss'>('all')
  const [sort, setSort] = useState<Key>('revenue')
  const [desc, setDesc] = useState(true)
  const [limit, setLimit] = useState(20)

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    const r = rows.filter(
      (x) =>
        (!s || x.company.toLowerCase().includes(s)) &&
        (sector === 'all' || x.sector === sector) &&
        (profit === 'all' || (profit === 'profit' ? (x.pat ?? 0) > 0 : (x.pat ?? 0) <= 0)),
    )
    return [...r].sort((a, b) => {
      if (sort === 'company') return desc ? b.company.localeCompare(a.company) : a.company.localeCompare(b.company)
      const av = a[sort as NumKey], bv = b[sort as NumKey]
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      return desc ? bv - av : av - bv
    })
  }, [rows, q, sector, profit, sort, desc])

  function by(k: Key) {
    if (k === sort) setDesc(!desc)
    else {
      setSort(k)
      setDesc(k !== 'company')
    }
  }
  const arrow = (k: Key) => (k === sort ? (desc ? ' ↓' : ' ↑') : '')

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div>
          <label htmlFor="scr-q" className="sr-only">Search companies</label>
          <input
            id="scr-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${rows.length} companies`}
            className="w-full min-h-[48px] px-4 rounded border-2 border-gray-300 bg-white font-sans text-base text-black placeholder:text-gray-500 focus:outline-none focus:border-black"
          />
        </div>
        <div>
          <label htmlFor="scr-sector" className="sr-only">Sector</label>
          <select id="scr-sector" value={sector} onChange={(e) => setSector(e.target.value)} className="w-full min-h-[48px] px-4 rounded border border-gray-300 bg-white font-sans text-sm font-semibold text-black">
            <option value="all">All sectors</option>
            {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="scr-profit" className="sr-only">Profit or loss</label>
          <select id="scr-profit" value={profit} onChange={(e) => setProfit(e.target.value as typeof profit)} className="w-full min-h-[48px] px-4 rounded border border-gray-300 bg-white font-sans text-sm font-semibold text-black">
            <option value="all">Profit and loss</option>
            <option value="profit">Profitable only</option>
            <option value="loss">Loss-making only</option>
          </select>
        </div>
      </div>

      {/* Phones: sort control and cards */}
      <div className="md:hidden mt-4">
        <label htmlFor="scr-sort" className="sr-only">Sort by</label>
        <select
          id="scr-sort"
          value={`${sort}:${desc ? 'desc' : 'asc'}`}
          onChange={(e) => { const [k, d] = e.target.value.split(':'); setSort(k as Key); setDesc(d === 'desc') }}
          className="w-full min-h-[48px] px-4 rounded border border-gray-300 bg-white font-sans text-sm font-semibold text-black"
        >
          {COLS.flatMap(([k, l]) => [
            <option key={`${k}d`} value={`${k}:desc`}>{l}: highest first</option>,
            <option key={`${k}a`} value={`${k}:asc`}>{l}: lowest first</option>,
          ])}
          <option value="company:asc">Company: A to Z</option>
        </select>
        <p className="mt-3 font-sans text-sm text-gray-600" role="status">{shown.length} companies</p>
        <ul className="mt-2 space-y-3">
          {shown.slice(0, limit).map((r) => (
            <li key={r.slug} className="rounded-lg border border-gray-200 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex flex-wrap items-center gap-2">
                  <Link href={`/${r.slug}`} className="font-serif text-lg font-bold text-black hover:text-brand-red">{r.company}</Link>
                  <ListingBadge company={r.company} />
                </span>
                <span className="shrink-0 font-sans text-xs text-gray-500">{r.period} · {r.basis}</span>
              </div>
              <p className="font-sans text-sm text-gray-500">{r.sector}</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 font-sans text-sm">
                {COLS.map(([k, l]) => (
                  <div key={k}>
                    <dt className="text-gray-600">{l}</dt>
                    <dd className={`font-semibold tabular-nums ${tone(k, r[k])}`}>{fmt(k, r[k])}</dd>
                  </div>
                ))}
                {r.buffer != null && (
                  <div>
                    <dt className="text-gray-600">Losses covered</dt>
                    <dd className={`font-semibold ${r.buffer < 12 ? 'text-red-600' : 'text-black'}`}>{r.buffer >= 36 ? '3+ years' : `${r.buffer} months`}</dd>
                  </div>
                )}
              </dl>
            </li>
          ))}
        </ul>
        {shown.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + 20)}
            className="mt-3 w-full min-h-[48px] rounded-lg border border-gray-300 font-sans text-sm font-semibold text-black hover:border-black"
          >
            Show 20 more ({shown.length - limit} left)
          </button>
        )}
      </div>

      {/* Larger screens: sortable table */}
      <div className="hidden md:block mt-6 overflow-x-auto">
        <p className="mb-2 font-sans text-sm text-gray-600" role="status">{shown.length} companies · select a column heading to sort</p>
        <table className="w-full font-sans text-sm">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th scope="col" className="py-2 pr-3" aria-sort={sort === 'company' ? (desc ? 'descending' : 'ascending') : 'none'}>
                <button type="button" onClick={() => by('company')} className="min-h-[44px] font-semibold text-black">Company{arrow('company')}</button>
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold text-black">Year</th>
              {COLS.map(([k, l]) => (
                <th key={k} scope="col" className="py-2 pr-3 text-right" aria-sort={sort === k ? (desc ? 'descending' : 'ascending') : 'none'}>
                  <button type="button" onClick={() => by(k)} className="min-h-[44px] font-semibold text-black whitespace-nowrap">{l}{arrow(k)}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.slug} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2.5 pr-3">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link href={`/${r.slug}`} className="font-semibold text-black hover:text-brand-red">{r.company}</Link>
                    <ListingBadge company={r.company} />
                  </span>
                  <span className="block text-xs text-gray-500">{r.sector}</span>
                </td>
                <td className="py-2.5 pr-3 text-gray-600 whitespace-nowrap">{r.period}<span className="block text-xs">{r.basis}</span></td>
                {COLS.map(([k]) => (
                  <td key={k} className={`py-2.5 pr-3 text-right tabular-nums whitespace-nowrap ${tone(k, r[k])}`}>{fmt(k, r[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
