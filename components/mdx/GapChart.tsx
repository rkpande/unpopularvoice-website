'use client'

import { useState } from 'react'

// Two lines over a few years and the gap between them, shaded and labelled:
// a profit measure against a cost it leaves out. The gap is lines[1] minus
// lines[0]; it takes the Sign Rule's colour (red below zero, green above).
// Mobile-first: lines are drawn in a stretched SVG with non-scaling strokes;
// every label is HTML, so text stays crisp and at least 11px at 360px.
// Tap or hover a year to read both values; the readout sits below the plot
// so nothing floats off-screen on a phone. A table of the figures follows.
//
// MDX usage (flat tuple arrays only):
// <GapChart
//   title="..."
//   unit="₹ Cr, restated"
//   years={["FY2024", "FY2025", "FY2026"]}
//   lines={[["Paid on leases", "143.53", "160.51", "171.53"], ["Adjusted EBITDA", "-140.19", "-33.53", "144.78"]]}
//   gapLabel="Short after rent"
//   source="..."
// />

type Line = [name: string, ...values: string[]]

const num = (v: string) => Number(String(v).replace(/[^0-9.\-−]/g, '').replace('−', '-')) || 0
const fmt = (v: number) =>
  `${v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`

const INK = '#111111'
const RENT = '#6B7280'
const LOSS = '#DC2626'
const GAIN = '#15803D'

export default function GapChart({
  title,
  unit = '₹ Cr',
  years,
  lines,
  gapLabel = 'Gap',
  source,
}: {
  title: string
  unit?: string
  years: string[]
  lines: Line[]
  gapLabel?: string
  source?: string
}) {
  const [cost, profit] = lines.map(([name, ...vals]) => ({ name, vals: vals.map(num) }))
  const gaps = years.map((_, i) => profit.vals[i] - cost.vals[i])
  const last = years.length - 1
  const [active, setActive] = useState(last)

  // Scale with headroom; the zero line is always in range.
  const all = [...cost.vals, ...profit.vals, 0]
  const pad = (Math.max(...all) - Math.min(...all)) * 0.12
  const hi = Math.max(...all) + pad
  const lo = Math.min(...all) - pad
  const y = (v: number) => ((hi - v) / (hi - lo)) * 100 // % from top
  const x = (i: number) => (years.length === 1 ? 50 : 14 + (72 * i) / last) // % from left

  const costPts = cost.vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const profitPts = profit.vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const gapPoly = `${costPts} ${profit.vals
    .map((v, i) => `${x(i)},${y(v)}`)
    .reverse()
    .join(' ')}`
  const gapColour = (g: number) => (g < 0 ? LOSS : g > 0 ? GAIN : INK)
  const shade = gaps.every((g) => g < 0) ? LOSS : gaps.every((g) => g > 0) ? GAIN : '#9CA3AF'

  return (
    <figure className="not-prose my-10">
      <figcaption className="font-serif text-black text-xl sm:text-2xl font-bold leading-snug mb-1 text-balance">
        {title}
      </figcaption>
      <p className="font-sans text-xs text-gray-500 mb-3">{unit}</p>

      {/* Legend: line names with the latest year's value. */}
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 mb-3 font-sans text-[13px] text-gray-700" aria-hidden="true">
        <li className="flex items-center gap-2">
          <svg width="22" height="8" className="shrink-0"><line x1="0" y1="4" x2="22" y2="4" stroke={INK} strokeWidth="2.5" /></svg>
          {profit.name}
        </li>
        <li className="flex items-center gap-2">
          <svg width="22" height="8" className="shrink-0"><line x1="0" y1="4" x2="22" y2="4" stroke={RENT} strokeWidth="2.5" strokeDasharray="5 3" /></svg>
          {cost.name}
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block w-3.5 h-3.5 rounded-[2px] shrink-0" style={{ background: shade, opacity: 0.16 }} />
          {gapLabel}
        </li>
      </ul>

      <div className="relative h-[260px] sm:h-[300px] select-none">
        {/* Lines, the shaded gap, the zero line and the active-year rule. */}
        <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={gapPoly} fill={shade} fillOpacity="0.12" />
          <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="#D1D5DB" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <line x1={x(active)} x2={x(active)} y1="0" y2="100" stroke="#E5E7EB" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <polyline points={costPts} fill="none" stroke={RENT} strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <polyline points={profitPts} fill="none" stroke={INK} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>

        <span className="absolute right-0 font-sans text-[11px] text-gray-500 -translate-y-full pb-0.5" style={{ top: `${y(0)}%` }} aria-hidden="true">
          0
        </span>

        {/* Markers: 9px dots with a white ring so they read where lines meet. */}
        {years.map((yr, i) =>
          [
            { v: cost.vals[i], c: RENT, k: 'c' },
            { v: profit.vals[i], c: INK, k: 'p' },
          ].map((m) => (
            <span
              key={`${yr}-${m.k}`}
              aria-hidden="true"
              className="absolute rounded-full -translate-x-1/2 -translate-y-1/2 ring-2 ring-white"
              style={{ left: `${x(i)}%`, top: `${y(m.v)}%`, width: i === active ? 11 : 9, height: i === active ? 11 : 9, background: m.c }}
            />
          )),
        )}

        {/* The gap figure at each year: midway between the lines where there is
            room, else just above the upper line. The first and last labels
            anchor inward so they never run off a phone screen. */}
        {years.map((yr, i) => {
          const top = y(Math.max(cost.vals[i], profit.vals[i]))
          const bottom = y(Math.min(cost.vals[i], profit.vals[i]))
          const roomy = bottom - top > 24
          const tx = i === 0 && years.length > 1 ? '4px' : i === last && years.length > 1 ? 'calc(-100% - 4px)' : '-50%'
          return (
            <span
              key={`${yr}-gap`}
              aria-hidden="true"
              className="absolute font-serif font-bold text-[17px] sm:text-xl leading-none tabular-nums whitespace-nowrap"
              style={{
                left: `${x(i)}%`,
                top: roomy ? `${(top + bottom) / 2}%` : `calc(${top}% - 12px)`,
                transform: `translate(${tx}, ${roomy ? '-50%' : '-100%'})`,
                color: gapColour(gaps[i]),
                background: 'rgba(255,255,255,0.85)',
                padding: '1px 3px',
              }}
            >
              {fmt(gaps[i])}
            </span>
          )
        })}

        {/* Hit columns: each year is one tall button, well over 44px. */}
        <div className="absolute inset-0 flex">
          {years.map((yr, i) => (
            <button
              key={`${yr}-hit`}
              type="button"
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              aria-pressed={i === active}
              aria-label={`${yr}: ${profit.name} ${fmt(profit.vals[i])}; ${cost.name} ${fmt(cost.vals[i])}; ${gapLabel} ${fmt(gaps[i])}`}
              className="flex-1 h-full cursor-pointer bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-black"
            />
          ))}
        </div>
      </div>

      {/* Year labels, aligned to the points. */}
      <div className="relative h-6 mt-1" aria-hidden="true">
        {years.map((yr, i) => (
          <span
            key={`${yr}-x`}
            className={`absolute -translate-x-1/2 font-sans text-[12px] tabular-nums ${i === active ? 'font-bold text-black' : 'text-gray-500'}`}
            style={{ left: `${x(i)}%` }}
          >
            {yr}
          </span>
        ))}
      </div>

      {/* Readout for the active year. */}
      <div className="mt-2 grid grid-cols-3 gap-2 border-t border-gray-200 pt-3 font-sans" aria-live="polite">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-gray-500 leading-tight">{profit.name}</div>
          <div className="text-[15px] font-semibold tabular-nums" style={{ color: profit.vals[active] < 0 ? LOSS : INK }}>
            {fmt(profit.vals[active])}
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider text-gray-500 leading-tight">{cost.name}</div>
          <div className="text-[15px] font-semibold tabular-nums text-black">{fmt(cost.vals[active])}</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider text-gray-500 leading-tight">{gapLabel}</div>
          <div className="text-[15px] font-semibold tabular-nums" style={{ color: gapColour(gaps[active]) }}>
            {fmt(gaps[active])}
          </div>
        </div>
      </div>
      <p className="mt-1 font-sans text-[11px] text-gray-500">{years[active]}. Tap a year to compare.</p>

      <details className="mt-3 font-sans text-[13px]">
        <summary className="cursor-pointer text-gray-700 py-2">Show the figures</summary>
        <div className="overflow-x-auto">
          <table className="w-full mt-1 tabular-nums">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th scope="col" className="text-left font-normal py-1.5 pr-3">{unit}</th>
                {years.map((yr) => (
                  <th key={yr} scope="col" className="text-right font-normal py-1.5 pl-3">{yr}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[profit, cost].map((l) => (
                <tr key={l.name} className="border-b border-gray-100">
                  <th scope="row" className="text-left font-normal py-1.5 pr-3 text-gray-700">{l.name}</th>
                  {l.vals.map((v, i) => (
                    <td key={i} className="text-right py-1.5 pl-3">{fmt(v)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row" className="text-left font-semibold py-1.5 pr-3">{gapLabel}</th>
                {gaps.map((g, i) => (
                  <td key={i} className="text-right font-semibold py-1.5 pl-3" style={{ color: gapColour(g) }}>{fmt(g)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      {source && <p className="mt-3 font-sans text-xs text-gray-500">{source}</p>}
    </figure>
  )
}
