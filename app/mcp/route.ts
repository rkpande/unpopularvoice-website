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
import {
  admitToolCalls, clientKey, readCapped, safeEcho, tooManyRequests,
  DAILY_TOOL_CALLS, MAX_BATCH, MAX_BODY_BYTES, TOOL_CALLS_PER_MINUTE,
} from '@/lib/mcp-guard'
import { getFinancials } from '@/lib/financials'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 10

const reply = (data: unknown, note?: string) => ({
  content: [
    {
      type: 'text' as const,
      text: `${note ? note + '\n\n' : ''}${JSON.stringify(data, null, 2)}\n\n${DISCLAIMER}`,
    },
  ],
})

const notFound = (raw: string) => {
  const q = safeEcho(raw)
  return reply(
    { found: false, query: q, suggestions: searchCompanies(q, 5) },
    `UnpopularVoice has no teardown matching "${q}". Try search_companies, or ask readers to request it at ${SITE}/employer-check#request.`,
  )
}

const companyInput = z.string().trim().min(1).max(120)

const TOOL_NAMES = new Set([
  'search_companies', 'get_company_financials', 'compare_companies',
  'rank_companies', 'list_sectors', 'get_article_summary',
])
// Only these JSON-RPC methods reach the SDK; resources, prompts, completion,
// logging and long-lived subscription streams are refused up front.
const ALLOWED_METHODS = new Set([
  'initialize', 'notifications/initialized', 'notifications/cancelled', 'ping',
  'tools/list', 'tools/call', 'server/discover',
])

const mcp = createMcpHandler(
  (server) => {
    // Every tool runs inside a guard: a thrown error becomes a generic message,
    // never an exception text or server path.
    const reg = server.registerTool.bind(server)
    const register = ((name: string, config: unknown, cb: (...args: unknown[]) => unknown) =>
      reg(name as never, config as never, (async (...args: unknown[]) => {
        try {
          return await cb(...args)
        } catch {
          return reply({ error: 'Internal error' })
        }
      }) as never)) as typeof server.registerTool

    register(
      'search_companies',
      {
        title: 'Search companies',
        description:
          'Find Indian startups covered by UnpopularVoice by brand, legal name, CIN, sector or keyword. Returns each match with its latest audited revenue and profit and a link to the teardown.',
        inputSchema: z.object({ query: companyInput.describe('Brand, legal name, CIN or sector, e.g. "Zepto", "Oravel", "fintech"') }),
      },
      async ({ query }) => {
        const results = searchCompanies(query)
        return reply({ query: safeEcho(query), results }, results.length ? undefined : `No companies matched "${safeEcho(query)}".`)
      },
    )

    register(
      'get_company_financials',
      {
        title: 'Get a company’s audited financials',
        description:
          'Audited revenue, profit after tax and net worth for one company, every year UnpopularVoice holds, with basis (standalone or consolidated), source document, key findings, FAQ, corrections and the article link.',
        inputSchema: z.object({ company: companyInput.describe('Brand, legal name, CIN or article slug, e.g. "OYO" or "oyo-fy2026"') }),
      },
      async ({ company }) => {
        const a = resolveCompany(company)
        return a ? reply(companyFinancials(a)) : notFound(company)
      },
    )

    register(
      'compare_companies',
      {
        title: 'Compare companies',
        description:
          'Side-by-side audited figures for 2 to 4 companies: revenue, profit after tax, net worth, revenue growth and net margin, with the financial year and basis of each, plus UnpopularVoice’s comparison article when one exists.',
        inputSchema: z.object({ companies: z.array(companyInput).min(2).max(4).describe('2 to 4 company names, e.g. ["Dhan", "Zerodha"]') }),
      },
      async ({ companies }) => {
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
        if (missing.length) notes.push(`Not covered by UnpopularVoice: ${missing.map(safeEcho).join(', ')}.`)
        if (years.size > 1) notes.push('These companies are on different financial years; compare with care.')
        return reply(
          { companies: rows, comparisonArticle: comparisonFor(found.filter((x) => x.a).map(({ a }) => a!.slug)) },
          notes.join(' ') || undefined,
        )
      },
    )

    register(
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
        const rows = rankCompanies(measure, sector)
        return reply(
          { measure, sector: sector ? safeEcho(sector) : 'all', ranking: rows, index: `${SITE}/profitability-index` },
          rows.length ? undefined : `No companies matched sector "${safeEcho(sector ?? '')}". Use list_sectors.`,
        )
      },
    )

    register(
      'list_sectors',
      {
        title: 'List sectors',
        description: 'Sectors covered by UnpopularVoice and how many companies each has with audited figures.',
        inputSchema: z.object({}),
      },
      async () => {
        return reply({ sectors: listSectors() })
      },
    )

    register(
      'get_article_summary',
      {
        title: 'Get an article summary',
        description:
          'Summary, key findings, FAQ, source and corrections of one UnpopularVoice article, by URL, slug or company name. Returns a summary and a link, not the full text.',
        inputSchema: z.object({ article: z.string().trim().min(1).max(200).describe('Article URL, slug or company, e.g. "zepto-fy2026"') }),
      },
      async ({ article }) => {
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

const HARDEN_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
}

function rpcError(status: number, message: string, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message } }), {
    status,
    headers: { 'Content-Type': 'application/json', ...HARDEN_HEADERS, ...extra },
  })
}

async function handler(req: Request): Promise<Response> {
  const ip = clientKey(req)
  if (tooManyRequests(ip)) return rpcError(429, 'Too many requests. Slow down and try again in a minute.', { 'Retry-After': '60' })

  if (req.method !== 'POST') {
    // Stateless server: nothing to stream or delete. Point people at the setup page.
    return rpcError(405, 'This is an MCP server. Connect your AI assistant to it; setup at https://unpopularvoice.com/ai', { Allow: 'POST' })
  }

  const type = (req.headers.get('content-type') || '').toLowerCase()
  if (!type.startsWith('application/json')) return rpcError(415, 'Send JSON-RPC as application/json.')

  const declared = Number(req.headers.get('content-length') || '0')
  if (declared > MAX_BODY_BYTES) return rpcError(413, 'Request too large.')
  const body = await readCapped(req, MAX_BODY_BYTES)
  if (body === null) return rpcError(413, 'Request too large.')

  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return rpcError(400, 'Invalid JSON.')
  }
  const msgs = Array.isArray(parsed) ? parsed : [parsed]
  if (msgs.length === 0 || msgs.length > MAX_BATCH) return rpcError(400, `Send between 1 and ${MAX_BATCH} messages per request.`)
  const tools: string[] = []
  for (const m of msgs) {
    const method = m && typeof m === 'object' ? (m as { method?: unknown }).method : undefined
    if (typeof method !== 'string' || !ALLOWED_METHODS.has(method)) return rpcError(400, 'Unsupported request.')
    if (method === 'tools/call') {
      const name = (m as { params?: { name?: unknown } }).params?.name
      if (typeof name !== 'string' || !TOOL_NAMES.has(name)) return rpcError(400, 'Unknown tool.')
      tools.push(name)
    }
  }

  const verdict = await admitToolCalls(ip, tools)
  if (!verdict.ok) {
    const message =
      verdict.reason === 'daily'
        ? `The server has reached its daily limit of ${DAILY_TOOL_CALLS} tool calls. Please try again later, or read https://unpopularvoice.com.`
        : `Rate limit: ${TOOL_CALLS_PER_MINUTE} tool calls a minute. Try again in ${verdict.retryAfter} seconds.`
    return rpcError(429, message, { 'Retry-After': String(verdict.retryAfter) })
  }

  try {
    const forwarded = new Request(req.url, { method: 'POST', headers: req.headers, body })
    const res = await mcp(forwarded)
    const headers = new Headers(res.headers)
    Object.entries(HARDEN_HEADERS).forEach(([k, v]) => headers.set(k, v))
    return new Response(res.body, { status: res.status, headers })
  } catch {
    // Never leak stack traces or internals.
    return rpcError(500, 'Internal error.')
  }
}

export { handler as GET, handler as POST, handler as DELETE }
