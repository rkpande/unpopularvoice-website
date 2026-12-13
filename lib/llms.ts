import { getAllArticles, getArticleBySlug, bestMetaDescription, formatDisplayDate, firstSentence, type ArticleMeta } from './articles'
import { getAllComparisons } from './comparisons'
import { getAllSectors, MIN_INDEXABLE_SECTOR, primarySector } from './sectors'
import { getAllAuthors } from './authors'
import { getFinancials } from './financials'

// llms.txt (llmstxt.org) and llms-full.txt, built from the same content as the
// site so they never fall behind it. Plain language only: the house rule on
// filing jargon applies here too.

const SITE = 'https://unpopularvoice.com'

const cr = (v: number) => `₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`

function figuresLine(a: ArticleMeta): string {
  const f = getFinancials(a)
  if (!f) return ''
  const parts: string[] = [`${f.period} ${f.basis}`]
  if (f.revenueCr != null) parts.push(`revenue ${cr(f.revenueCr)}`)
  if (f.patCr != null) parts.push(`${f.patCr >= 0 ? 'profit' : 'loss'} after tax ${cr(f.patCr)}`)
  return parts.join(', ')
}

const HEADER = `# UnpopularVoice

> Forensic reads of Indian startups' audited accounts: revenue, profit, cash flow, debt and what drives them, with every figure traced to the company's own audited financial statements or IPO prospectus. No press releases, no projections.

UnpopularVoice is an independent Indian publication. Each teardown reads one company's audited annual accounts, filed with the Registrar of Companies, or its IPO prospectus, and says whether the figures are standalone (one legal entity) or consolidated (the whole group). Amounts are in Indian rupees crore (₹1 Cr = ₹10 million). Financial years run April to March: FY2026 is the year to 31 March 2026. Facts, inferences and estimates are labelled as such, and every correction to a published figure is listed publicly. Content is analysis, not investment advice.`

function sections() {
  const articles = getAllArticles()
  const comparisons = getAllComparisons()
  const sectors = getAllSectors().filter((s) => s.count >= MIN_INDEXABLE_SECTOR)
  const bySector = new Map<string, ArticleMeta[]>()
  for (const a of articles) {
    const s = primarySector(a.sector)
    bySector.set(s, [...(bySector.get(s) ?? []), a])
  }
  return { articles, comparisons, sectors, bySector }
}

export function buildLlmsTxt(): string {
  const { comparisons, sectors, bySector } = sections()
  const out: string[] = [HEADER, '']

  out.push('## Indexes and tools', '')
  out.push(`- [Profitability Index](${SITE}/profitability-index): every company covered, ranked by audited profit and margin; CSV at ${SITE}/profitability-index.csv`)
  out.push(`- [Screener](${SITE}/screener): revenue, growth, profit, margin and net worth for every company covered`)
  out.push(`- [Employer Check](${SITE}/employer-check): is a startup safe to join, from its audited accounts`)
  out.push(`- [IPO Tracker](${SITE}/ipo): which covered startups have listed, are taking IPO bids or have published a draft prospectus, with dates and sources`)
  out.push(`- [All teardowns](${SITE}/articles)`, `- [All comparisons](${SITE}/compare)`, '')

  out.push('## Comparisons', '')
  for (const c of comparisons) out.push(`- [${c.title}](${SITE}/compare/${c.slug}): ${c.category}. ${firstSentence(c.thesis, 200)}`)
  out.push('')

  out.push('## Teardowns by sector', '')
  const names = Array.from(bySector.keys()).sort((x, y) => x.localeCompare(y))
  for (const name of names) {
    const sec = sectors.find((s) => s.label === name)
    out.push(sec ? `### [${name}](${SITE}/sector/${sec.slug})` : `### ${name}`, '')
    for (const a of bySector.get(name)!) {
      const fig = figuresLine(a)
      out.push(`- [${a.title}](${SITE}/${a.slug}): ${a.company}${fig ? `, ${fig}` : ''}`)
    }
    out.push('')
  }

  out.push('## Standards', '')
  out.push(`- [About](${SITE}/about): who publishes UnpopularVoice and why`)
  out.push(`- [Editorial standards](${SITE}/editorial-standards): sources, checking, fact / inference / estimate labels, corrections policy`)
  out.push(`- [Methodology](${SITE}/methodology): how the Reality Check and Employer Check scores are built`)
  out.push(`- [Corrections](${SITE}/corrections): every correction to a published figure`)
  for (const au of getAllAuthors()) out.push(`- [${au.name}](${SITE}/author/${au.slug}): ${au.role}`)
  out.push('')

  out.push('## MCP server', '')
  out.push(`- [Use UnpopularVoice with AI](${SITE}/ai): connect an AI assistant to ${SITE}/mcp (Model Context Protocol, read-only, free) to search companies and get audited figures`, '')

  out.push('## Optional', '')
  out.push(`- [Full text for language models](${SITE}/llms-full.txt): summary, key questions and audited figures of every piece`)
  out.push(`- [RSS feed](${SITE}/feed.xml)`, `- [Reality Check](${SITE}/reality-check)`, `- [Subscribe](${SITE}/subscribe): free email when a new teardown is published`)
  out.push(`- [Sitemap](${SITE}/sitemap.xml)`, '')
  return out.join('\n')
}

export function buildLlmsFullTxt(): string {
  const { articles, comparisons } = sections()
  const out: string[] = [HEADER, '']
  out.push('This file holds the summary, key questions and audited headline figures of every UnpopularVoice piece. Each section links to the full article, which carries the complete analysis, charts and sources.', '')

  for (const a of articles) {
    const full = getArticleBySlug(a.slug)
    out.push(`## ${a.title}`, '')
    out.push(`URL: ${SITE}/${a.slug}`)
    out.push(`Company: ${a.company}${a.cin ? ` (CIN ${a.cin})` : ''}. Sector: ${a.sector}.`)
    const fig = figuresLine(a)
    if (fig) out.push(`Figures: ${fig}.`)
    out.push(`Published: ${formatDisplayDate(a.publishedAt ?? a.updatedAt)}. Updated: ${formatDisplayDate(a.updatedAt)}.`)
    out.push(`Source: ${a.dataSource}`, '')
    out.push(bestMetaDescription(a), '')
    if (a.tldr?.length) {
      out.push('Key points:')
      for (const t of a.tldr) out.push(`- ${t}`)
      out.push('')
    }
    const faqs = full?.faqItems ?? a.faqItems ?? []
    for (const q of faqs) out.push(`Q: ${q.q}`, `A: ${q.a.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')}`, '')
    if (a.corrections?.length) {
      out.push('Corrections:')
      for (const [date, note] of a.corrections) out.push(`- ${date}: ${note}`)
      out.push('')
    }
  }

  out.push('# Comparisons', '')
  for (const c of comparisons) {
    out.push(`## ${c.title}`, '', `URL: ${SITE}/compare/${c.slug}`, `Category: ${c.category}.`, '', c.excerpt ?? c.thesis, '')
    const faqs = (c as { faqItems?: { q: string; a: string }[] }).faqItems ?? []
    for (const q of faqs) out.push(`Q: ${q.q}`, `A: ${q.a}`, '')
  }
  return out.join('\n')
}
