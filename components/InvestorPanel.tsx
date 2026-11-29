import Link from 'next/link'
import type { ArticleMeta } from '@/lib/articles'
import { getFinancials, formatCr, formatPct, ordinal, type PeerBenchmark } from '@/lib/financials'
import { signTone, toneText } from '@/lib/tone'
import FollowCompany from './FollowCompany'

// For investors and analysts: where the company sits among its peers, and its
// audited figures for every year we hold. Built from the database export, so
// it never disagrees with the indexes.
export default function InvestorPanel({ article, bench }: { article: ArticleMeta; bench: PeerBenchmark | null }) {
  const f = getFinancials(article)
  if (!f) return null
  const history = (f.history ?? []).filter((h) => h[1] != null || h[2] != null)
  const maxRev = Math.max(1, ...history.map((h) => Math.abs(h[1] ?? 0)))
  const basis = f.basis === 'consolidated' ? 'group' : 'standalone'

  return (
    <section aria-labelledby="peers-h" className="not-prose mt-12 border-t-2 border-black pt-6">
      <h2 id="peers-h" className="font-serif text-black text-2xl font-bold leading-snug">
        How {article.company} compares
      </h2>

      {bench && (bench.margin || bench.growth) && (
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          {bench.margin && (
            <div className="rounded-lg border border-gray-200 p-4">
              <dt className="font-sans text-sm text-gray-600">Net margin, {f.period}</dt>
              <dd className={`font-serif text-3xl font-bold leading-tight ${toneText[signTone(formatPct(bench.margin.value))]}`}>
                {formatPct(bench.margin.value)}
              </dd>
              <dd className="mt-1 font-sans text-sm text-gray-700">
                {ordinal(bench.margin.rank)} of {bench.margin.of} {bench.group} · median {formatPct(bench.margin.median)}
              </dd>
            </div>
          )}
          {bench.growth && (
            <div className="rounded-lg border border-gray-200 p-4">
              <dt className="font-sans text-sm text-gray-600">Revenue growth, {f.period}</dt>
              <dd className={`font-serif text-3xl font-bold leading-tight ${toneText[signTone(formatPct(bench.growth.value, true))]}`}>
                {formatPct(bench.growth.value, true)}
              </dd>
              <dd className="mt-1 font-sans text-sm text-gray-700">
                {ordinal(bench.growth.rank)} of {bench.growth.of} {bench.group} · median {formatPct(bench.growth.median, true)}
              </dd>
            </div>
          )}
        </dl>
      )}

      {history.length >= 2 && (
        <div className="mt-6">
          <h3 className="font-sans text-base font-semibold text-black">
            Revenue and profit by year <span className="font-normal text-gray-600">({basis}, ₹ Cr)</span>
          </h3>
          <table className="mt-3 w-full font-sans text-sm">
            <thead className="sr-only">
              <tr><th>Year</th><th>Revenue</th><th>Profit after tax</th></tr>
            </thead>
            <tbody>
              {history.map(([year, rev, pat]) => (
                <tr key={year} className="border-b border-gray-100 last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-black whitespace-nowrap align-top w-16">{year}</th>
                  <td className="py-2 pr-3 align-top">
                    <div className="h-2.5 rounded-sm bg-black" style={{ width: `${Math.max(2, (Math.abs(rev ?? 0) / maxRev) * 100)}%` }} aria-hidden="true" />
                    <span className="mt-1 block text-gray-800 tabular-nums">{formatCr(rev)}</span>
                  </td>
                  <td className={`py-2 text-right align-top tabular-nums whitespace-nowrap font-semibold ${toneText[signTone(pat ?? null, 'profit')]}`}>
                    {formatCr(pat)}
                    <span className="block font-normal text-gray-500">{pat != null && pat < 0 ? 'loss' : 'profit'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {bench && bench.peers.length > 0 && (
        <p className="mt-5 font-sans text-sm text-gray-700 leading-relaxed">
          Closest in size:{' '}
          {bench.peers.map((p, i) => (
            <span key={p.slug}>
              {i > 0 && ', '}
              <Link href={`/${p.slug}`} className="font-semibold text-black underline underline-offset-4 decoration-gray-300 hover:decoration-black">{p.company}</Link>
            </span>
          ))}
          .
        </p>
      )}

      <p className="mt-3 font-sans text-sm text-gray-500 leading-relaxed">
        Each company&apos;s latest audited year; years and bases differ between companies.{' '}
        <Link href="/screener" className="inline-flex items-center min-h-[44px] font-semibold text-black underline underline-offset-4 hover:text-brand-red">
          Screen all companies
        </Link>
      </p>
      <FollowCompany company={article.company} />
    </section>
  )
}
