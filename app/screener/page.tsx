import type { Metadata } from 'next'
import Link from 'next/link'
import { getAllArticles } from '@/lib/articles'
import { getFinancials, getIndexedCompanies, onePerCompany, netMarginPct, revenueGrowthPct, bufferMonths } from '@/lib/financials'
import { primarySector } from '@/lib/sectors'
import ScreenerGrid, { type ScreenerRow } from '@/components/browse/ScreenerGrid'
import { datasetFreshness } from '@/lib/dataset-ld'

const SITE_URL = 'https://unpopularvoice.com'

function rows(): ScreenerRow[] {
  return getIndexedCompanies(onePerCompany(getAllArticles())).map((a) => {
    const f = getFinancials(a)!
    return {
      slug: a.slug,
      company: a.company,
      sector: primarySector(a.sector),
      period: f.period,
      basis: f.basis === 'consolidated' ? 'group' : 'standalone',
      revenue: f.revenueCr,
      growth: revenueGrowthPct(a),
      pat: f.patCr,
      margin: netMarginPct(a),
      netWorth: f.netWorthCr ?? null,
      buffer: bufferMonths(a),
    }
  })
}

export function generateMetadata(): Metadata {
  const n = rows().length
  const description = `Revenue, growth, profit, margin and net worth of ${n} Indian startups, from their audited accounts. Sort, filter by sector, and download the data.`
  return {
    title: { absolute: `Indian startup financials: ${n} companies screened | UnpopularVoice` },
    description,
    alternates: { canonical: `${SITE_URL}/screener` },
    openGraph: { title: `Indian startup financials: ${n} companies`, description, url: `${SITE_URL}/screener`, type: 'website' },
  }
}

export default function ScreenerPage() {
  const data = rows()
  const sectors = Array.from(new Set(data.map((r) => r.sector))).sort()
  const profitable = data.filter((r) => (r.pat ?? 0) > 0).length
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Indian startup financials screener',
    description: `Audited revenue, profit after tax, net margin, revenue growth and net worth for ${data.length} Indian startups, one row per company, latest audited year.`,
    url: `${SITE_URL}/screener`,
    isAccessibleForFree: true,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    creator: { '@type': 'Organization', name: 'UnpopularVoice', url: SITE_URL },
    spatialCoverage: 'India',
    ...datasetFreshness(),
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${SITE_URL}/profitability-index.csv` }],
  }

  return (
    <div className="min-h-[calc(100vh-72px)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 sm:pt-16 pb-10">
          <div className="w-12 h-1 bg-brand-red mb-6" />
          <h1 className="font-serif text-white text-4xl sm:text-6xl font-bold leading-[1.05] text-balance">
            Indian startup financials, screened.
          </h1>
          <p className="mt-4 font-sans text-white/70 text-lg leading-relaxed max-w-2xl">
            Revenue, growth, profit, margin and net worth for {data.length} startups, each from its latest audited accounts.
            {' '}{profitable} are profitable.
          </p>
          <p className="mt-4 font-sans text-sm text-white/60">
            <a href="/profitability-index.csv" className="underline underline-offset-4 hover:text-white">Download the data (CSV)</a>
            {' · '}
            <Link href="/methodology" className="underline underline-offset-4 hover:text-white">How figures are checked</Link>
          </p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
        <ScreenerGrid rows={data} sectors={sectors} />
        <p className="mt-6 font-sans text-sm text-gray-600 leading-relaxed max-w-3xl">
          Each row is the company&apos;s latest audited year on the basis its teardown leads with (group or standalone), so
          years and bases differ between companies. Growth compares with the prior year on the same basis. Free to reuse
          with credit to UnpopularVoice. Not investment advice.
        </p>
      </div>
    </div>
  )
}
