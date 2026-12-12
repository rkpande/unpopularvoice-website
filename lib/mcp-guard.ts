// Abuse controls for the public MCP server (/mcp). The server is read-only and
// holds no secrets or personal data, so the risks are cost and availability:
// request floods, oversized or batched payloads, and quota exhaustion on the
// Redis shared with company alerts. Controls, outermost first:
//   1. Method, content type, streamed body size, batch size, JSON-RPC method
//      allowlist and tool-name allowlist (nothing unexpected reaches the SDK).
//   2. Per-IP request limit held in memory on each server instance (no Redis),
//      so floods never reach Redis or the MCP handler. IPv6 is keyed per /64.
//   3. Per-IP tool-call limit (10 a minute), checked in memory first and then
//      in Redis with ONE atomic script call per request: rejected calls never
//      count towards the daily total and never cost extra Redis commands.
//   4. A site-wide daily ceiling on tool calls; once hit, each instance stops
//      calling Redis until UTC midnight.
// No personal data is stored: an IP appears only in a one-minute counter key.
import { Redis } from '@upstash/redis'

export const TOOL_CALLS_PER_MINUTE = 10
export const REQUESTS_PER_MINUTE = 60 // all requests per IP, per instance
export const DAILY_TOOL_CALLS = 2000 // whole server
export const MAX_BODY_BYTES = 16 * 1024
export const MAX_BATCH = 5

let client: Redis | null = null
function redis(): Redis | null {
  if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) return null
  if (!client) client = new Redis({ url: process.env.KV_REST_API_URL.trim(), token: process.env.KV_REST_API_TOKEN.trim() })
  return client
}

/**
 * The caller's address as recorded by Vercel's edge, reduced to a rate-limit
 * key: IPv4 as is, IPv6 by its /64 prefix (one host usually holds a whole /64).
 */
export function clientKey(req: Request): string {
  const raw =
    req.headers.get('x-real-ip') ||
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0] ||
    req.headers.get('x-forwarded-for')?.split(',')[0] ||
    'unknown'
  const ip = raw.trim().replace(/[^0-9a-fA-F:.]/g, '').slice(0, 45) || 'unknown'
  if (!ip.includes(':')) return ip
  const parts = ip.toLowerCase().split('::')[0].split(':').filter(Boolean)
  return `v6:${parts.slice(0, 4).join(':')}`
}

// ── In-memory counters (per server instance) ────────────────────────────────
const memory = new Map<string, { n: number; reset: number }>()
function memoryCount(key: string, add: number): number {
  const now = Date.now()
  if (memory.size > 5000) memory.forEach((v, k) => v.reset < now && memory.delete(k))
  const e = memory.get(key)
  if (!e || e.reset < now) {
    memory.set(key, { n: add, reset: now + 60_000 })
    return add
  }
  e.n += add
  return e.n
}

export function tooManyRequests(ip: string): boolean {
  return memoryCount(`req:${ip}`, 1) > REQUESTS_PER_MINUTE
}

let dailyClosedUntil = 0 // set once the server-wide daily cap is hit

// One atomic call: count the IP's calls; only if within its limit, count the
// day and record which tools were used. Returns [ipCount, dayCount, admitted].
const ADMIT = `
local n = redis.call('INCRBY', KEYS[1], ARGV[1])
if n == tonumber(ARGV[1]) then redis.call('EXPIRE', KEYS[1], 70) end
if n > tonumber(ARGV[2]) then return {n, -1, 0} end
local d = redis.call('INCRBY', KEYS[2], ARGV[1])
if d == tonumber(ARGV[1]) then redis.call('EXPIRE', KEYS[2], 172800) end
if d > tonumber(ARGV[3]) then return {n, d, 0} end
for i = 4, #ARGV do redis.call('HINCRBY', KEYS[3], ARGV[i], 1) end
redis.call('EXPIRE', KEYS[3], 10368000)
return {n, d, 1}
`

export type ToolCallVerdict = { ok: true } | { ok: false; reason: 'ip' | 'daily'; retryAfter: number }

/** Admits `tools` (one entry per tool call in the request) for this caller. */
export async function admitToolCalls(ip: string, tools: string[]): Promise<ToolCallVerdict> {
  const calls = tools.length
  if (calls === 0) return { ok: true }
  const now = Date.now()
  const secsToMinute = 60 - Math.floor((now / 1000) % 60)
  const midnight = new Date(now)
  midnight.setUTCHours(24, 0, 0, 0)

  if (now < dailyClosedUntil) return { ok: false, reason: 'daily', retryAfter: Math.ceil((dailyClosedUntil - now) / 1000) }
  // Cheap check first: an IP already over its limit on this instance never touches Redis.
  if (memoryCount(`tool:${ip}`, calls) > TOOL_CALLS_PER_MINUTE) return { ok: false, reason: 'ip', retryAfter: secsToMinute }

  const r = redis()
  if (!r) return { ok: true } // local development: the in-memory limit above applies
  const day = new Date(now).toISOString().slice(0, 10)
  try {
    const [, d, admitted] = await r.eval<string[], [number, number, number]>(
      ADMIT,
      [`mcp:rl:${ip}:${Math.floor(now / 60000)}`, `mcp:day:${day}`, `mcp:usage:${day}`],
      [String(calls), String(TOOL_CALLS_PER_MINUTE), String(DAILY_TOOL_CALLS), ...tools],
    )
    if (admitted === 1) return { ok: true }
    if (d === -1) return { ok: false, reason: 'ip', retryAfter: secsToMinute }
    dailyClosedUntil = midnight.getTime()
    return { ok: false, reason: 'daily', retryAfter: Math.ceil((dailyClosedUntil - now) / 1000) }
  } catch {
    // Redis unreachable: the in-memory per-IP limit above still applied.
    return { ok: true }
  }
}

/** Reads a request body, giving up as soon as it passes `max` bytes. */
export async function readCapped(req: Request, max: number): Promise<string | null> {
  if (!req.body) return ''
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel().catch(() => {})
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let off = 0
  for (const c of chunks) {
    all.set(c, off)
    off += c.byteLength
  }
  return new TextDecoder().decode(all)
}

/** Text a caller sent that we echo back: one line, printable, short. */
export function safeEcho(s: string): string {
  return s
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}
