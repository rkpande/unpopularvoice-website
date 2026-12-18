import legalEntities from './legal-entities.json'
import { getListing } from './listings'

// Legal names keyed by CIN, from the database of filed accounts
// (regenerate with the export when a new company is added).
const LEGAL: Record<string, string> = legalEntities

// schema.org Organization for the company a piece is about: brand name, the
// registered legal name and its Corporate Identity Number, so answer engines
// can tie "OYO" to Oravel Stays Limited unambiguously.
export function companyLd(company: string, cin?: string, url?: string) {
  const id = cin?.trim().toUpperCase()
  const legalName = id ? LEGAL[id] : undefined
  // Listed companies carry their exchange symbol, so answer engines can tie
  // the brand to the traded share.
  const listing = getListing(company)
  const ticker = listing?.stage === 'listed' && listing.symbol ? `NSE: ${listing.symbol}` : undefined
  return {
    '@type': 'Organization',
    name: company,
    ...(legalName ? { legalName } : {}),
    ...(id ? { identifier: { '@type': 'PropertyValue', propertyID: 'CIN', value: id } } : {}),
    ...(url ? { url } : {}),
    ...(ticker ? { tickerSymbol: ticker } : {}),
  }
}

// The document the figures come from, as a citation answer engines can read.
export function sourceLd(dataSource: string | undefined, company: string, cin?: string) {
  if (!dataSource) return undefined
  return { '@type': 'CreativeWork', name: dataSource, author: companyLd(company, cin) }
}
