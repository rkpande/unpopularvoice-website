// Rate limit and usage counts for the MCP server, in the same Upstash Redis as
// company alerts. Only tool calls are limited (10 a minute per IP); connecting
// and listing tools are free. No personal data is stored: the IP is used only
// as a one-minute counter key, and usage is kept as daily totals per tool.
import { Redis } from '@upstash/redis'

export const TOOL_CALLS_PER_MINUTE = 10

let client: Redis | null = null
function redis(): Redis | null {
  if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) return null
  if (!client) client = new Redis({ url: process.env.KV_REST_API_URL.trim(), token: process.env.KV_REST_API_TOKEN.trim() })
  return client
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return fwd || req.headers.get('x-real-ip') || 'unknown'
}

/** Counts one tool call; returns seconds to wait when over the limit, else 0. */
export async function overLimit(ip: string, calls: number): Promise<number> {
  const r = redis()
  if (!r || calls === 0) return 0
  const window = Math.floor(Date.now() / 60000)
  const key = `mcp:rl:${ip}:${window}`
  try {
    const n = await r.incrby(key, calls)
    if (n === calls) await r.expire(key, 70)
    return n > TOOL_CALLS_PER_MINUTE ? 60 - Math.floor((Date.now() / 1000) % 60) : 0
  } catch {
    return 0 // never block readers because the counter store is down
  }
}

export async function countUse(tool: string): Promise<void> {
  const r = redis()
  if (!r) return
  const day = new Date().toISOString().slice(0, 10)
  try {
    await r.hincrby(`mcp:usage:${day}`, tool, 1)
    await r.expire(`mcp:usage:${day}`, 60 * 60 * 24 * 120)
  } catch {
    /* usage counts are best-effort */
  }
}
