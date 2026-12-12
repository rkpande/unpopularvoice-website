// Data behind the UnpopularVoice MCP server (/mcp). Everything here is read
// from the same article frontmatter that feeds the screener and indexes, so
// the server always says what the site says, corrections included. Summaries
// and figures only: full article text stays on the site.
import { getAllArticles, getArticleBySlug, bestMetaDescription, formatDisplayDate, type ArticleMeta } from './articles'
import { getAllComparisons } from './comparisons'
import { getFinancials, getIndexedCompanies, onePerCompany, netMarginPct, revenueGrowthPct } from './financials'
import { primarySector } from './sectors'
import legalEntities from './legal-entities.json'

export const SITE = 'https://unpopularvoice.com'
const LEGAL: Record<string, string> = legalEntities

export const DISCLAIMER =
  'Source: UnpopularVoice (unpopularvoice.com), from audited accounts and IPO prospectuses. Figures in ₹ crore; Indian financial years end 31 March (FY2026 = year to 31 March 2026). Analysis, not investment advice. Cite and link the article when using these figures.'

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(private|pvt|limited|ltd|llp|inc|the)\b\.?/g, ' ')
    .replace(/[^a-z0-9]/g, '')

const legalName = (a: ArticleMeta) => (a.cin ? LEGAL[a.cin.trim().toUpperCase()] : undefined)

// Content is fixed for the life of a deployment, so read it once per server
// instance instead of re-reading every file on every call.
let allCache: ArticleMeta[] | null = null
let primaryCache: ArticleMeta[] | null = null
let comparisonCache: ReturnType<typeof getAllComparisons> | null = null
const fullCache = new Map<string, ReturnType<typeof getArticleBySlug>>()
const comparisons = () => (comparisonCache ??= getAllComparisons())
const fullArticle = (slug: string) => {
  if (!fullCache.has(slug)) fullCache.set(slug, getArticleBySlug(slug))
  return fullCache.get(slug) ?? null
}

/** Every published piece, newest first. */
const all = () => (allCache ??= getAllArticles())

/** The primary teardown per company (the one carrying audited figures where one exists). */
const primaries = () => (primaryCache ??= buildPrimaries())
function buildPrimaries(): ArticleMeta[] {
  const everything = all()
  // Companies with no audited-figures block: prefer the main yearly teardown
  // (slug like bigbasket-fy25) over follow-ups such as a debt register.
  return onePerCompany(everything).map((a) => {
    if (getFinancials(a)) return a
    return everything.find((x) => x.company === a.company && /-fy\d/.test(x.slug)) ?? a
  })
}

function score(a: ArticleMeta, q: string): number {
  const nq = norm(q)
  if (!nq) return 0
  const fields = [a.company, a.slug, legalName(a) ?? '', a.cin ?? '']
  let best = 0
  for (const f of fields) {
    const nf = norm(f)
    if (!nf) continue
    if (nf === nq) best = Math.max(best, 100)
    else if (nf.startsWith(nq) || nq.startsWith(nf)) best = Math.max(best, 80)
    else if (nf.includes(nq)) best = Math.max(best, 60)
  }
  if (!best && nq.length >= 3) {
    const hay = norm(`${a.sector} ${a.title}`)
    if (hay.includes(nq)) best = 30
  }
  return best
}

/** Best-matching company (primary teardown) for a name, slug, legal name or CIN. */
export function resolveCompany(q: string): ArticleMeta | null {
  const ranked = primaries()
    .map((a) => ({ a, s: score(a, q) }))
    .filter((x) => x.s >= 60)
    .sort((x, y) => y.s - x.s)
  return ranked[0]?.a ?? null
}

export function searchCompanies(q: string, limit = 10) {
  return primaries()
    .map((a) => ({ a, s: score(a, q) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s)
    .slice(0, limit)
    .map(({ a }) => companyCard(a))
}

function round(v: number | null | undefined, dp = 2): number | null {
  return v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** dp) / 10 ** dp
}

export function companyCard(a: ArticleMeta) {
  const f = getFinancials(a)
  return {
    company: a.company,
    legalName: legalName(a) ?? null,
    cin: a.cin ?? null,
    sector: primarySector(a.sector),
    latestYear: f?.period ?? null,
    basis: f?.basis ?? null,
    revenueCr: round(f?.revenueCr),
    profitAfterTaxCr: round(f?.patCr),
    article: `${SITE}/${a.slug}`,
  }
}

export function companyFinancials(a: ArticleMeta) {
  const f = getFinancials(a)
  const full = fullArticle(a.slug)
  const otherPieces = all()
    .filter((x) => x.company === a.company && x.slug !== a.slug)
    .map((x) => ({ title: x.title, url: `${SITE}/${x.slug}` }))
  return {
    ...companyCard(a),
    title: a.title,
    summary: bestMetaDescription(a),
    keyFindings: a.tldr ?? [],
    figures: f
      ? {
          period: f.period,
          basis: f.basis,
          revenueCr: round(f.revenueCr),
          profitAfterTaxCr: round(f.patCr),
          netWorthCr: round(f.netWorthCr),
          revenueGrowthPct: round(revenueGrowthPct(a), 1),
          netMarginPct: round(netMarginPct(a), 1),
          history: (f.history ?? []).map(([period, rev, pat, nw]) => ({
            period,
            revenueCr: round(rev),
            profitAfterTaxCr: round(pat),
            netWorthCr: round(nw),
          })),
        }
      : null,
    source: a.dataSource,
    published: formatDisplayDate(a.publishedAt ?? a.updatedAt),
    updated: formatDisplayDate(a.updatedAt),
    corrections: (a.corrections ?? []).map(([date, note]) => ({ date, note })),
    faq: (full?.faqItems ?? []).map((x) => ({ q: x.q, a: x.a.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1') })),
    otherPieces,
  }
}

export function comparisonFor(slugs: string[]) {
  const set = new Set(slugs)
  const c = comparisons().find((cmp) => {
    const members = [cmp.companyA, cmp.companyB, cmp.companyC].filter(Boolean) as string[]
    return members.filter((m) => set.has(m)).length >= 2
  })
  return c ? { title: c.title, url: `${SITE}/compare/${c.slug}` } : null
}

export type RankMeasure = 'profit' | 'loss' | 'margin' | 'growth' | 'revenue'

export function rankCompanies(measure: RankMeasure, sector?: string, limit = 10) {
  let rows = getIndexedCompanies(primaries())
  if (sector) {
    const ns = norm(sector)
    rows = rows.filter((a) => norm(a.sector).includes(ns))
  }
  const val = (a: ArticleMeta): number | null => {
    const f = getFinancials(a)
    switch (measure) {
      case 'profit': return f?.patCr ?? null
      case 'loss': return f?.patCr != null ? -f.patCr : null
      case 'revenue': return f?.revenueCr ?? null
      case 'growth': return revenueGrowthPct(a)
      case 'margin': {
        // Margins on tiny revenue bases mislead; same floor as the Profitability Index.
        if ((f?.revenueCr ?? 0) < 50) return null
        return netMarginPct(a)
      }
    }
  }
  return rows
    .map((a) => ({ a, v: val(a) }))
    .filter((x): x is { a: ArticleMeta; v: number } => x.v != null && Number.isFinite(x.v))
    .sort((x, y) => y.v - x.v)
    .slice(0, limit)
    .map(({ a }, i) => ({
      rank: i + 1,
      ...companyCard(a),
      revenueGrowthPct: round(revenueGrowthPct(a), 1),
      netMarginPct: round(netMarginPct(a), 1),
    }))
}

export function articleSummary(q: string) {
  const nq = norm(q.replace(/^https?:\/\/[^/]+\//, '').replace(/^\//, ''))
  const art = all().find((a) => norm(a.slug) === nq) ?? resolveCompany(q)
  if (!art) return null
  const full = fullArticle(art.slug)
  return {
    title: art.title,
    url: `${SITE}/${art.slug}`,
    company: art.company,
    summary: bestMetaDescription(art),
    keyFindings: art.tldr ?? [],
    faq: (full?.faqItems ?? []).map((x) => ({ q: x.q, a: x.a.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1') })),
    source: art.dataSource,
    published: formatDisplayDate(art.publishedAt ?? art.updatedAt),
    updated: formatDisplayDate(art.updatedAt),
    corrections: (art.corrections ?? []).map(([date, note]) => ({ date, note })),
  }
}

export function listSectors() {
  const counts = new Map<string, number>()
  for (const a of getIndexedCompanies(primaries())) {
    const s = primarySector(a.sector)
    counts.set(s, (counts.get(s) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .sort((x, y) => y[1] - x[1])
    .map(([sector, companies]) => ({ sector, companies }))
}
