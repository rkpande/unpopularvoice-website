// Daily scan of SEBI's list of draft offer documents, run on Vercel by the
// `ipo-scan` schedule (app/api/ipo-scan/route.ts). TypeScript port of
// dataextraction/sebi_ipo.py; both read the same rules (data/ipo-rules.json).
//
// Each run: read SEBI's listing (newest pages), read every new prospectus that
// fits in the time budget, check NSE's list of equities for listings, rebuild
// the VC-backed startup list and store it in Redis. /ipo reads it from there.
//
// A company is listed only when its prospectus says it was incorporated in
// 2005 or later AND names two venture funds, or one venture fund selling shares
// in the IPO, in its shareholding rows. Nothing is typed by hand.
import { Redis } from '@upstash/redis'
import { extractText, getDocumentProxy } from 'unpdf'
import rules from '@/data/ipo-rules.json'
import seed from '@/data/sebi-filings-seed.json'
import type { PipelineCompany, PipelinePayload } from '@/lib/ipo-pipeline'

const HOST = 'https://www.sebi.gov.in'
const LIST_URL = `${HOST}/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=10`
const AJAX_URL = `${HOST}/sebiweb/ajax/home/getnewslistinfo.jsp`
export const NSE_EQUITY_L = 'https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv'
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

export const KEY_FILINGS = 'ipo:filings' // hash: SEBI filing id -> FilingRec
export const KEY_PIPELINE = 'ipo:pipeline' // PipelinePayload
export const PIPELINE_TAG = 'ipo-pipeline'

const RECENT_DAYS = 45 // listing pages are read back this far on each run
const WINDOW_DAYS = 548 // companies shown: a main document within 18 months
const MAX_ATTEMPTS = 6

interface Funds {
  [family: string]: { entity: string; seller: boolean }
}
export interface FilingRec {
  id: string
  url: string
  title: string
  posted: string
  company: string
  doc?: string | null
  rank?: number
  pdf?: string | null
  checked?: boolean
  error?: string
  attempts?: number
  cin?: string | null
  incorporated?: number | null
  funds?: Funds
  issue?: string | null
  noPromoter?: boolean
  vcBacked?: boolean
}

// ── Rules ────────────────────────────────────────────────────────────────
const FUND_RE: [string, RegExp][] = Object.entries(rules.funds as Record<string, string>).map(([k, p]) => [k, new RegExp(p, 'g')])
const GROWTH = new Set(rules.growth as string[])
const STARTUP_SINCE = rules.startupSince as number
const HOLDING_FIGURE = /\b\d{1,3}(?:,\d{2,3}){1,4}\b|\b\d{1,2}\.\d{1,2}\s?%|\bEquity Shares\b/
const HOLDING_WORDS = /Selling Shareholder|shareholding|Equity Shares held|pre-Offer|Shareholder|allott/i
const SELLER = /Investor Selling Shareholder|Selling Shareholder/i
const OFF_CONTEXT =
  /P\/E|Peer Group|Industry Report|Redseer|CRISIL|Frost|Technopak|experience in|is currently a|partner of|director (?:on|of) the board/i

const DOC_TYPES: [RegExp, string, number][] = [
  [/\bRHP\b|Red Herring Prospectus/i, 'Red herring prospectus', 3],
  [/\bUDRHP|Updated Draft/i, 'Updated draft prospectus', 2],
  [/\bDRHP\b|Draft Red Herring|Draft Offer Document|Draft Letter of Offer|Draft Prospectus/i, 'Draft prospectus', 1],
]
const SKIP_DOC = /addendum|corrigendum|abridged|withdraw|letter of offer\b(?!.*draft)/i
const DOC_TOKEN = /^(.*?(?:\bU?DRHP(?:\s*[- ]?\s*(?:I+|1))?|\bRHP)\b)/i
const NO_TYPE: [string, number] = ['Offer document', 1]
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December'
const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' }

// ── Titles and names ─────────────────────────────────────────────────────
function cleanTitle(title: string): string {
  const m = title.match(DOC_TOKEN)
  return m && !SKIP_DOC.test(m[1]) ? m[1] : title
}

export function docType(title: string): [string, number] | null {
  title = cleanTitle(title)
  if (SKIP_DOC.test(title)) return null
  if (!/\b(DRHP|UDRHP|RHP|prospectus|offer document|letter of offer|addendum|corrigendum|notice|withdraw)/i.test(title)) return NO_TYPE
  for (const [rx, words, rank] of DOC_TYPES) if (rx.test(title)) return [words, rank]
  return null
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()

export function companyOf(title: string): string {
  title = cleanTitle(title)
  title = title.replace(/[\s\-–_]*\b(?:U?DRHP|RHP)(?:\s*[- ]?\s*(?:I+|1))?\s*$/i, '')
  let name = title.split(/\s*[-–_]\s*(?=(?:Draft|DRHP|UDRHP|RHP|Red Herring|Updated|Addendum|Corrigendum)\b)|\s*[-–_]\s*$/i)[0]
  name = name.replace(/\s*[-–_]\s*$/, '').trim()
  if (name === name.toUpperCase() && /[A-Z]/.test(name)) {
    name = name
      .split(/\s+/)
      .map((w) => (w.length <= 3 && !['AND', 'OF', 'THE'].includes(w) ? w : cap(w)))
      .join(' ')
      .replace(/\b(And|Of|The)\b/g, (m) => m.toLowerCase())
  }
  name = name.replace(/\((\w)/g, (_, c: string) => '(' + c.toUpperCase())
  return name.replace(/\s+/g, ' ')
}

export function companyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(limited|ltd|private|pvt|india|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
}

const unescapeHtml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')

// ── HTTP ─────────────────────────────────────────────────────────────────
async function get(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  let last: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, {
        ...init,
        cache: 'no-store',
        headers: { 'User-Agent': UA, Referer: LIST_URL, Accept: 'text/html,application/pdf,*/*', ...(init.headers || {}) },
        signal: AbortSignal.timeout(init.timeoutMs ?? 60_000),
      })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r
    } catch (e) {
      last = e
      await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)))
    }
  }
  throw new Error(`fetch failed: ${url}: ${String((last as Error)?.message ?? last)}`)
}

const ROW_RE =
  /<td>\s*([A-Z][a-z]{2}) (\d{1,2}), (\d{4})\s*<\/td>\s*<td>\s*<a href=["'](https:\/\/www\.sebi\.gov\.in\/filings\/public-issues\/[^"']+?_(\d+)\.html)["'][^>]*?title="([^"]*)"/g

function parseRows(html: string) {
  return [...html.matchAll(ROW_RE)].map(([, mon, d, y, url, id, title]) => ({
    id,
    url,
    title: unescapeHtml(title.split(/<br|<a /)[0]).trim(),
    posted: `${y}-${MON[mon]}-${d.padStart(2, '0')}`,
  }))
}

async function listPage(n: number) {
  if (n === 0) return parseRows(await (await get(LIST_URL)).text())
  const form = new URLSearchParams({
    nextValue: String(n), next: 'n', search: '', fromDate: '', toDate: '', fromYear: '', toYear: '', deptId: '',
    sid: '3', ssid: '15', smid: '10', ssidhidden: '15', intmid: '-1', sText: 'Filings',
    ssText: 'Draft Offer Documents filed with SEBI', smText: '', doDirect: String(n),
  })
  const r = await get(AJAX_URL, {
    method: 'POST',
    body: form,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
    timeoutMs: 120_000,
  })
  return parseRows(await r.text())
}

async function prospectusPdf(filingUrl: string): Promise<string | null> {
  const page = await (await get(filingUrl)).text()
  const m = page.match(/https:\/\/www\.sebi\.gov\.in\/sebi_data\/attachdocs\/[^'"\s]+?\.pdf/i)
  return m ? m[0] : null
}

async function pdfText(url: string, timeoutMs: number): Promise<string> {
  const r = await get(url, { timeoutMs })
  const buf = new Uint8Array(await r.arrayBuffer())
  const doc = await getDocumentProxy(buf)
  const { text } = await extractText(doc, { mergePages: true })
  return text
}

// ── Reading a prospectus ─────────────────────────────────────────────────
function incorporatedYear(t: string): number | null {
  const cin = t.slice(0, 200_000).match(/Corporate Identity Number\s*:?\s*([LU]\d{5}[A-Z]{2}((?:19|20)\d\d)[A-Z]{3}\d{6})/)
  if (cin) return Number(cin[2])
  const pats = [
    new RegExp(
      `(?:originally |was )?incorporated.{0,420}?(?:on|dated)\\s+(?:(${MONTHS})\\s+\\d{1,2},?\\s+(\\d{4})|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:day of\\s+)?(${MONTHS}),?\\s+(\\d{4}))`,
      'gi',
    ),
    /incorporated[^.]{0,160}?\b(?:in|on)\s+(?:the year\s+)?((?:19|20)\d\d)\b/gi,
  ]
  const head = t.slice(0, 400_000)
  for (const p of pats) {
    const years: number[] = []
    for (const m of head.matchAll(p)) for (const g of m.slice(1)) if (g && /^(19|20)\d\d$/.test(g)) years.push(Number(g))
    if (years.length) return Math.min(...years) // the earliest stated is the original incorporation
  }
  return null
}

function fundsNamed(t: string): Funds {
  const found: Funds = {}
  for (const [name, rx] of FUND_RE) {
    rx.lastIndex = 0
    for (const m of t.matchAll(rx)) {
      const start = m.index!
      const end = start + m[0].length
      const after = t.slice(end, end + 250)
      const window = t.slice(Math.max(0, start - 250), start) + after
      if (OFF_CONTEXT.test(t.slice(Math.max(0, start - 120), end + 120))) continue
      if (!(HOLDING_FIGURE.test(window) && HOLDING_WORDS.test(window))) continue
      const seller = SELLER.test(after.slice(0, 160))
      const prev = found[name]
      if (!prev || (seller && !prev.seller)) {
        const entity = t.slice(start, end + 60).replace(/\s+/g, ' ').split(',')[0].trim()
        found[name] = { entity: entity.slice(0, 80), seller }
      }
      if (found[name].seller) break
    }
  }
  return found
}

export function qualifies(funds: Funds): boolean {
  const venture = Object.entries(funds).filter(([k]) => !GROWTH.has(k))
  return venture.length >= 2 || venture.some(([, v]) => v.seller)
}

function issueSize(t: string): string | null {
  const head = t.slice(0, 60_000).replace(/\s+/g, ' ')
  const m = head.match(/FRESH ISSUE OF UP TO [^.]{0,160}?AGGREGATING UP TO ₹\s?([\d,.]+)\s*(CRORE|MILLION|LAKH)/i)
  if (!m) return null
  const v = Number(m[1].replace(/,/g, ''))
  if (!Number.isFinite(v)) return null
  const unit = m[2].toLowerCase()
  const cr = unit === 'million' ? v / 10 : unit === 'lakh' ? v / 100 : v
  return `₹${Math.round(cr).toLocaleString('en-US')} Cr of new shares`
}

export function classify(text: string) {
  const flat = text.replace(/\s+/g, ' ')
  const year = incorporatedYear(flat)
  const funds = fundsNamed(flat)
  const cin = flat.slice(0, 200_000).match(/Corporate Identity Number\s*:?\s*([LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6})/)
  return {
    cin: cin ? cin[1] : null,
    incorporated: year,
    funds,
    noPromoter: /(do not have an identifiable promoter|does not have an identifiable promoter|professionally managed company)/i.test(
      flat.slice(0, 300_000),
    ),
    issue: issueSize(flat),
    vcBacked: Boolean(year && year >= STARTUP_SINCE && qualifies(funds)),
  }
}

// ── NSE ──────────────────────────────────────────────────────────────────
async function nseListed(): Promise<Map<string, { symbol: string; listedOn: string }>> {
  const csv = await (await get(NSE_EQUITY_L)).text()
  const out = new Map<string, { symbol: string; listedOn: string }>()
  for (const line of csv.split(/\r?\n/).slice(1)) {
    const c = line.split(',').map((x) => x.trim())
    if (c.length < 4 || !['EQ', 'BE', 'BZ', 'SM', 'ST'].includes(c[2])) continue
    const m = c[3].match(/^(\d{2})-([A-Z]{3})-(\d{4})$/)
    if (!m) continue
    const mon = MON[m[2].charAt(0) + m[2].slice(1).toLowerCase()]
    out.set(companyKey(c[1]), { symbol: c[0], listedOn: `${m[3]}-${mon}-${m[1]}` })
  }
  return out
}

// ── Build ────────────────────────────────────────────────────────────────
const isoDaysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)

export function buildPipeline(filings: FilingRec[], nse: Map<string, { symbol: string; listedOn: string }>): PipelineCompany[] {
  const horizon = isoDaysAgo(WINDOW_DAYS)
  const byCo = new Map<string, FilingRec[]>()
  for (const r of filings) {
    if (!r.doc || r.posted < horizon) continue
    const k = companyKey(r.company)
    byCo.set(k, [...(byCo.get(k) ?? []), r])
  }
  const out: PipelineCompany[] = []
  for (const [key, docs] of byCo) {
    docs.sort((a, b) => a.posted.localeCompare(b.posted) || (a.rank ?? 0) - (b.rank ?? 0))
    const latest = docs[docs.length - 1]
    let funds: Funds = {}
    let year: number | null = null
    for (const d of docs) {
      funds = { ...funds, ...(d.funds ?? {}) }
      year = year || d.incorporated || null
    }
    if (!(year && year >= STARTUP_SINCE && qualifies(funds))) continue
    const listed = nse.get(key)
    const lastWith = <K extends keyof FilingRec>(k: K) => [...docs].reverse().find((d) => d[k])?.[k] ?? null
    out.push({
      key,
      company: latest.company,
      document: latest.doc!,
      posted: latest.posted,
      firstFiled: docs[0].posted,
      sebiUrl: latest.url,
      incorporated: year,
      cin: (lastWith('cin') as string | null) ?? null,
      backers: Object.keys(funds).sort((a, b) => Number(GROWTH.has(a)) - Number(GROWTH.has(b)) || (a < b ? -1 : a > b ? 1 : 0)),
      issue: (lastWith('issue') as string | null) ?? null,
      noPromoter: docs.some((d) => d.noPromoter),
      listed: listed && listed.listedOn >= docs[0].posted ? listed : null,
    })
  }
  return out.sort((a, b) => b.posted.localeCompare(a.posted))
}

// ── Run ──────────────────────────────────────────────────────────────────
function redis(): Redis {
  return new Redis({ url: process.env.KV_REST_API_URL!.trim(), token: process.env.KV_REST_API_TOKEN!.trim() })
}

export async function runScan({ budgetMs = 240_000 } = {}) {
  const t0 = Date.now()
  const left = () => budgetMs - (Date.now() - t0)
  const kv = redis()
  const log: string[] = []

  // 1. Known filings; first run copies in the 18 months scanned locally.
  let stored = ((await kv.hgetall<Record<string, FilingRec>>(KEY_FILINGS)) ?? {}) as Record<string, FilingRec>
  if (Object.keys(stored).length === 0) {
    stored = seed as unknown as Record<string, FilingRec>
    const ids = Object.keys(stored)
    for (let i = 0; i < ids.length; i += 100) {
      await kv.hset(KEY_FILINGS, Object.fromEntries(ids.slice(i, i + 100).map((id) => [id, stored[id]])))
    }
    log.push(`seeded ${ids.length}`)
  }
  const save = (r: FilingRec) => kv.hset(KEY_FILINGS, { [r.id]: r })

  // 2. New rows on SEBI's listing, back to RECENT_DAYS.
  const cutoff = isoDaysAgo(RECENT_DAYS)
  let added = 0
  for (let n = 0; n < 4; n++) {
    const rows = await listPage(n)
    for (const row of rows) {
      const prev = stored[row.id]
      if (prev && prev.title === row.title) continue
      const kind = docType(row.title)
      const rec: FilingRec = { ...prev, ...row, company: companyOf(row.title), doc: kind ? kind[0] : null, rank: kind ? kind[1] : undefined }
      if (!kind) rec.checked = true
      stored[row.id] = rec
      await save(rec)
      added++
    }
    if (!rows.length || rows[rows.length - 1].posted < cutoff) break
  }
  log.push(`new rows ${added}`)

  // 3. Read prospectuses not yet read, newest first, while time allows.
  const todo = Object.values(stored)
    .filter((r) => r.doc && r.posted >= cutoff && !(r.checked && r.pdf) && (r.attempts ?? 0) < MAX_ATTEMPTS)
    .sort((a, b) => b.posted.localeCompare(a.posted))
  let read = 0
  for (const rec of todo) {
    if (left() < 90_000) break
    try {
      rec.pdf = await prospectusPdf(rec.url)
      if (rec.pdf) {
        Object.assign(rec, classify(await pdfText(rec.pdf, Math.min(left() - 30_000, 200_000))))
        rec.checked = true
        delete rec.error
        read++
        log.push(`read ${rec.company}: vc=${rec.vcBacked}`)
      }
    } catch (e) {
      rec.attempts = (rec.attempts ?? 0) + 1
      rec.error = String((e as Error).message ?? e).slice(0, 200)
      log.push(`error ${rec.company}: ${rec.error.slice(0, 80)}`)
    }
    await save(rec)
  }
  log.push(`read ${read} of ${todo.length} waiting`)

  // 4. Listings, rebuild, store.
  const nse = await nseListed()
  const payload: PipelinePayload = {
    checkedAt: new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10), // IST date
    rule: `incorporated ${STARTUP_SINCE} or later, and two venture funds (or one selling in the IPO) named as shareholders in the prospectus`,
    nseSource: NSE_EQUITY_L,
    companies: buildPipeline(Object.values(stored), nse),
  }
  await kv.set(KEY_PIPELINE, payload)
  log.push(`companies ${payload.companies.length}`)
  return { ms: Date.now() - t0, log }
}
