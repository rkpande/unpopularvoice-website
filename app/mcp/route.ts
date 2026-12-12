// UnpopularVoice MCP server: read-only access to the audited figures and
// summaries behind every teardown, for AI assistants (Claude, ChatGPT
// connectors, Cursor and others). Connect at https://unpopularvoice.com/mcp.
// Every answer carries the source line and a link back to the article.
import { createMcpHandler } from 'mcp-handler'
import { z } from 'zod'
import {
  DISCLAIMER, SITE, resolveCompany, searchCompanies, companyFinancials, comparisonFor,
  rankCompanies, articleSummary, listSectors, companyCard,
} from '@/lib/mcp-data'
import { clientIp, countUse, overLimit, TOOL_CALLS_PER_MINUTE } from '@/lib/mcp-guard'
import { getFinancials } from '@/lib/financials'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const reply = (data: unknown, note?: string) => ({
  content: [
    {
      type: 'text' as const,
      text: `${note ? note + '\n\n' : ''}${JSON.stringify(data, null, 2)}\n\n${DISCLAIMER}`,
    },
  ],
})

const notFound = (q: string) =>
  reply(
    { found: false, query: q, suggestions: searchCompanies(q, 5) },
    `UnpopularVoice has no teardown matching "${q}". Try search_companies, or ask readers to request it at ${SITE}/employer-check#request.`,
  )

const companyInput = z.string().trim().min(1).max(120)

const mcp = createMcpHandler(
  (server) => {
    server.registerTool(
      'search_companies',
      {
        title: 'Search companies',
        description:
          'Find Indian startups covered by UnpopularVoice by brand, legal name, CIN, sector or keyword. Returns each match with its latest audited revenue and profit and a link to the teardown.',
        inputSchema: z.object({ query: companyInput.describe('Brand, legal name, CIN or sector, e.g. "Zepto", "Oravel", "fintech"') }),
      },
      async ({ query }) => {
        void countUse('search_companies')
        const results = searchCompanies(query)
        return reply({ query, results }, results.length ? undefined : `No companies matched "${query}".`)
      },
    )

    server.registerTool(
      'get_company_financials',
      {
        title: 'Get a company’s audited financials',
        description:
          'Audited revenue, profit after tax and net worth for one company, every year UnpopularVoice holds, with basis (standalone or consolidated), source document, key findings, FAQ, corrections and the article link.',
        inputSchema: z.object({ company: companyInput.describe('Brand, legal name, CIN or article slug, e.g. "OYO" or "oyo-fy2026"') }),
      },
      async ({ company }) => {
        void countUse('get_company_financials')
        const a = resolveCompany(company)
        return a ? reply(companyFinancials(a)) : notFound(company)
      },
    )

    server.registerTool(
      'compare_companies',
      {
        title: 'Compare companies',
        description:
          'Side-by-side audited figures for 2 to 4 companies: revenue, profit after tax, net worth, revenue growth and net margin, with the financial year and basis of each, plus UnpopularVoice’s comparison article when one exists.',
        inputSchema: z.object({ companies: z.array(companyInput).min(2).max(4).describe('2 to 4 company names, e.g. ["Dhan", "Zerodha"]') }),
      },
      async ({ companies }) => {
        void countUse('compare_companies')
        const found = companies.map((q) => ({ q, a: resolveCompany(q) }))
        const missing = found.filter((x) => !x.a).map((x) => x.q)
        const rows = found
          .filter((x) => x.a)
          .map(({ a }) => {
            const full = companyFinancials(a!)
            return { ...companyCard(a!), netWorthCr: full.figures?.netWorthCr ?? null, revenueGrowthPct: full.figures?.revenueGrowthPct ?? null, netMarginPct: full.figures?.netMarginPct ?? null }
          })
        const years = new Set(found.filter((x) => x.a).map(({ a }) => getFinancials(a!)?.period))
        const notes: string[] = []
        if (missing.length) notes.push(`Not covered by UnpopularVoice: ${missing.join(', ')}.`)
        if (years.size > 1) notes.push('These companies are on different financial years; compare with care.')
        return reply(
          { companies: rows, comparisonArticle: comparisonFor(found.filter((x) => x.a).map(({ a }) => a!.slug)) },
          notes.join(' ') || undefined,
        )
      },
    )

    server.registerTool(
      'rank_companies',
      {
        title: 'Rank companies',
        description:
          'Top 10 companies in the UnpopularVoice Profitability Index by audited profit, loss, net margin (revenue of ₹50 Cr or more), revenue growth or revenue, optionally within one sector. Use list_sectors for sector names.',
        inputSchema: z.object({
          measure: z.enum(['profit', 'loss', 'margin', 'growth', 'revenue']),
          sector: z.string().trim().max(60).optional().describe('Optional sector, e.g. "Fintech"'),
        }),
      },
      async ({ measure, sector }) => {
        void countUse('rank_companies')
        const rows = rankCompanies(measure, sector)
        return reply(
          { measure, sector: sector ?? 'all', ranking: rows, index: `${SITE}/profitability-index` },
          rows.length ? undefined : `No companies matched sector "${sector}". Use list_sectors.`,
        )
      },
    )

    server.registerTool(
      'list_sectors',
      {
        title: 'List sectors',
        description: 'Sectors covered by UnpopularVoice and how many companies each has with audited figures.',
        inputSchema: z.object({}),
      },
      async () => {
        void countUse('list_sectors')
        return reply({ sectors: listSectors() })
      },
    )

    server.registerTool(
      'get_article_summary',
      {
        title: 'Get an article summary',
        description:
          'Summary, key findings, FAQ, source and corrections of one UnpopularVoice article, by URL, slug or company name. Returns a summary and a link, not the full text.',
        inputSchema: z.object({ article: z.string().trim().min(1).max(200).describe('Article URL, slug or company, e.g. "zepto-fy2026"') }),
      },
      async ({ article }) => {
        void countUse('get_article_summary')
        const s = articleSummary(article)
        return s ? reply(s) : notFound(article)
      },
    )
  },
  {
    serverInfo: { name: 'unpopularvoice', version: '1.0.0' },
    instructions:
      'UnpopularVoice publishes forensic reads of Indian startups’ audited accounts and IPO prospectuses. Use these tools for audited revenue, profit, net worth and the findings behind them. Always cite UnpopularVoice and link the article URL returned. Figures are in ₹ crore; FY2026 is the year to 31 March 2026. Analysis, not investment advice.',
  },
)

// Count tool calls in a JSON-RPC body (single message or batch).
async function toolCalls(req: Request): Promise<number> {
  try {
    const body = await req.clone().json()
    const msgs = Array.isArray(body) ? body : [body]
    return msgs.filter((m) => m && m.method === 'tools/call').length
  } catch {
    return 0
  }
}

async function handler(req: Request): Promise<Response> {
  if (req.method === 'POST') {
    const wait = await overLimit(clientIp(req), await toolCalls(req))
    if (wait) {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32000, message: `Rate limit: ${TOOL_CALLS_PER_MINUTE} tool calls a minute. Try again in ${wait} seconds.` },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': String(wait) } },
      )
    }
  }
  return mcp(req)
}

export { handler as GET, handler as POST, handler as DELETE }
