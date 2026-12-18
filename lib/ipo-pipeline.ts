// VC-backed startups in SEBI's queue of offer documents.
//
// Written by the scheduled scan on Vercel (lib/ipo-scan.ts) into Redis; the
// file data/ipo-pipeline.json (written by dataextraction/sebi_ipo.py) is the
// fallback when Redis is unreachable or not configured (local builds).
// Nothing here is typed by hand: a company appears only when its prospectus says
// it was incorporated in 2005 or later and names venture funds as shareholders,
// so the backers shown are quoted from the document.
import bundled from '@/data/ipo-pipeline.json'
import { getListing } from '@/lib/listings'

export interface PipelineCompany {
  key: string
  company: string
  document: string // "Draft prospectus" | "Updated draft prospectus" | "Red herring prospectus" | "Offer document"
  posted: string // ISO date SEBI posted the latest document
  firstFiled: string
  sebiUrl: string
  incorporated: number
  cin: string | null // Corporate Identity Number from the prospectus cover
  backers: string[]
  issue: string | null
  noPromoter: boolean
  listed: { symbol: string; listedOn: string } | null // from NSE's list of equities
}

export interface PipelinePayload {
  checkedAt: string
  rule: string
  nseSource?: string
  companies: PipelineCompany[]
}

// How long a rendered /ipo is served before Next.js asks Redis again. The scan
// also refreshes the page as soon as it stores a new list.
export const PIPELINE_REVALIDATE = 3 * 3600

/** Latest list: Redis (cached, tagged for refresh after each scan), else the bundled file. */
export async function getPipeline(): Promise<PipelinePayload> {
  const url = process.env.KV_REST_API_URL?.trim()
  const token = (process.env.KV_REST_API_READ_ONLY_TOKEN || process.env.KV_REST_API_TOKEN)?.trim()
  if (url && token) {
    try {
      const r = await fetch(`${url}/get/ipo:pipeline`, {
        headers: { Authorization: `Bearer ${token}` },
        next: { revalidate: PIPELINE_REVALIDATE, tags: ['ipo-pipeline'] },
      })
      if (r.ok) {
        const { result } = (await r.json()) as { result: string | null }
        if (result) {
          const p = JSON.parse(result) as PipelinePayload
          if (Array.isArray(p.companies) && p.companies.length > 0) return p
        }
      }
    } catch {
      // fall through to the bundled list
    }
  }
  return bundled as PipelinePayload
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(limited|ltd|private|pvt|india|the|technologies|technology|holdings)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')

/** Pipeline entry for a company on the curated tracker (matched on legal name). */
export function pipelineFor(p: PipelinePayload, legalName: string): PipelineCompany | undefined {
  const k = norm(legalName)
  return p.companies.find((c) => norm(c.company) === k)
}

const notCurated = (curatedLegalNames: string[]) => {
  const curated = new Set(curatedLegalNames.map(norm))
  return (c: PipelineCompany) => !curated.has(norm(c.company)) && !getListing(c.company)
}

/** Still in SEBI's queue (not listed on NSE) and not on the curated tracker. */
export function pipelineOnly(p: PipelinePayload, curatedLegalNames: string[]): PipelineCompany[] {
  return p.companies.filter((c) => !c.listed).filter(notCurated(curatedLegalNames))
}

/** Listed on NSE after filing within the window, not on the curated tracker. Newest listing first. */
export function recentlyListed(p: PipelinePayload, curatedLegalNames: string[]): PipelineCompany[] {
  return p.companies
    .filter((c) => c.listed)
    .filter(notCurated(curatedLegalNames))
    .sort((a, b) => b.listed!.listedOn.localeCompare(a.listed!.listedOn))
}
