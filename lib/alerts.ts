// Company alerts: readers follow a company and get one email when a new
// teardown of it is published. Follower lists live in Upstash Redis (Vercel
// Marketplace); keys are prefixed "alerts:". Server-only.
import { Redis } from '@upstash/redis'
import { SITE_URL, signLink } from './email'

let client: Redis | null = null
export function alertsConfigured(): boolean {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)
}
function redis(): Redis {
  if (!client) client = new Redis({ url: process.env.KV_REST_API_URL!.trim(), token: process.env.KV_REST_API_TOKEN!.trim() })
  return client
}

// One key per company, tolerant of case, spacing and company-form suffixes
// ("Swiggy Ltd" and "swiggy" follow the same company).
export function companyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(private|pvt|limited|ltd|llp|inc|india|technologies|technology)\b\.?/g, ' ')
    .replace(/[^a-z0-9]/g, '')
}

const setKey = (key: string) => `alerts:co:${key}`
const sentKey = (slug: string) => `alerts:sent:${slug}`

/** Adds the follower. Returns true when they were not already following. */
export async function follow(company: string, email: string): Promise<boolean> {
  const key = companyKey(company)
  const added = await redis().sadd(setKey(key), email)
  await redis().hset('alerts:names', { [key]: company })
  return added === 1
}

export async function unfollow(key: string, email: string): Promise<void> {
  await redis().srem(setKey(key), email)
}

export async function followers(company: string): Promise<string[]> {
  return (await redis().smembers(setKey(companyKey(company)))) as string[]
}

/** Marks an email as sent for this piece; false when it was sent before (no repeats). */
export async function markSent(slug: string, email: string): Promise<boolean> {
  return (await redis().sadd(sentKey(slug), email)) === 1
}

export function stopUrl(company: string, email: string): string {
  const key = companyKey(company)
  return `${SITE_URL}/alerts/stop?c=${encodeURIComponent(key)}&e=${encodeURIComponent(email)}&t=${signLink('alert', `${key}:${email}`)}`
}
