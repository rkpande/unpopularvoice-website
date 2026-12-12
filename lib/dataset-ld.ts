import { getAllArticles, parseUpdatedAt } from './articles'
import { getFinancials, getIndexedCompanies, onePerCompany } from './financials'
import { lastModified } from './corrections'

// Freshness and coverage fields for the Dataset markup on the index pages,
// computed from the same articles the tables are built from.
export function datasetFreshness() {
  const rows = getIndexedCompanies(onePerCompany(getAllArticles()))
  const years = rows
    .map((a) => Number(getFinancials(a)?.period?.replace('FY', '')))
    .filter((y) => Number.isFinite(y) && y > 2000)
  const latest = rows.reduce((m, a) => Math.max(m, lastModified(a.updatedAt, a.corrections).getTime()), 0)
  const first = Math.min(...years)
  const last = Math.max(...years)
  return {
    dateModified: new Date(latest || parseUpdatedAt('').getTime()).toISOString(),
    // Indian financial years: FY2025 runs 1 April 2024 to 31 March 2025.
    ...(years.length ? { temporalCoverage: `${first - 1}-04-01/${last}-03-31` } : {}),
    variableMeasured: [
      'Revenue from operations (₹ crore)',
      'Profit after tax (₹ crore)',
      'Net worth attributable to owners (₹ crore)',
      'Revenue growth (%)',
      'Net margin (%)',
    ],
  }
}
