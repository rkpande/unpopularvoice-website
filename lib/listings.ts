// IPO status of the companies we cover: listed, IPO under way, or draft
// prospectus published. Only companies with a teardown on the site appear.
//
// Every entry is a dated fact with its source. Nothing here is a forecast or
// a market price: share prices move, these facts do not. When a status
// changes (an IPO lists, a draft becomes a red herring prospectus), edit the
// entry and move CHECKED_AT. Confidential pre-filings are not listed: the
// document is not public, so there is nothing to read yet.

export const CHECKED_AT = '2026-12-18'

export type ListingStage = 'listed' | 'ipo' | 'filed'

interface Base {
  company: string // must match the articles' `company` field exactly
  legalName: string
  source: string // where the status and dates come from
  sourceUrl?: string // official page only (SEBI, exchange, company)
}

export interface Listed extends Base {
  stage: 'listed'
  listedOn: string // ISO date of the first trading day
  exchanges: string[]
  symbol?: string // NSE symbol; left out until an exchange source confirms it
  issuePriceRs?: number // left out until the allotment or an exchange notice confirms it
}

export interface IpoUnderWay extends Base {
  stage: 'ipo'
  bidOpen: string
  bidClose: string
  listingDue?: string // tentative, from the offer timetable
  priceBand: string
  issueSize?: string
}

export interface Filed extends Base {
  stage: 'filed'
  document: string // plain words: "Draft prospectus", "Updated draft prospectus"
  documentDate: string
  offer?: string
  note?: string
}

export type Listing = Listed | IpoUnderWay | Filed

export const LISTINGS: Listing[] = [
  // ── Listed ────────────────────────────────────────────────────────────
  {
    stage: 'listed',
    company: 'OYO',
    legalName: 'Oravel Stays Limited',
    listedOn: '2026-12-18',
    exchanges: ['NSE', 'BSE'],
    symbol: 'PRISMOYO',
    source: 'NSE list of equities (listed 18 December 2026, symbol PRISMOYO); price band was ₹12 to ₹13, final issue price not yet confirmed',
    sourceUrl: 'https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv',
  },
  {
    stage: 'listed',
    company: 'InCred Holdings',
    legalName: 'InCred Holdings Limited',
    listedOn: '2026-12-16',
    exchanges: ['NSE', 'BSE'],
    symbol: 'INCRDFIN',
    issuePriceRs: 130,
    source: 'NSE list of equities (listed 16 December 2026, symbol INCRDFIN); issue price ₹130 at the top of the ₹123 to ₹130 band',
    sourceUrl: 'https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv',
  },
  {
    stage: 'listed',
    company: 'Zetwerk',
    legalName: 'Zetwerk Manufacturing Businesses Limited',
    listedOn: '2026-10-23',
    exchanges: ['NSE', 'BSE'],
    symbol: 'ZETWERK',
    issuePriceRs: 151,
    source: 'Exchange listing; issue price ₹151 at the top of the ₹143 to ₹151 band',
  },
  {
    stage: 'listed',
    company: 'MoneyView',
    legalName: 'Moneyview Limited (formerly Whizdm Innovations)',
    listedOn: '2026-10-01',
    exchanges: ['NSE', 'BSE'],
    symbol: 'MONEYVIEW',
    issuePriceRs: 34,
    source: 'Exchange listing; issue price ₹34 at the top of the ₹32 to ₹34 band',
  },
  {
    stage: 'listed',
    company: 'RentoMojo',
    legalName: 'RentoMojo Limited',
    listedOn: '2026-09-17',
    exchanges: ['NSE', 'BSE'],
    symbol: 'RENTOMOJO',
    issuePriceRs: 404,
    source: 'Exchange listing; issue price ₹404 at the top of the ₹384 to ₹404 band',
  },
  {
    stage: 'listed',
    company: 'Kissht',
    legalName: 'OnEMI Technology Solutions Limited',
    listedOn: '2026-05-08',
    exchanges: ['NSE', 'BSE'],
    symbol: 'KISSHT',
    issuePriceRs: 171,
    source: 'Red herring prospectus on SEBI (April 2026) and exchange listing; issue price ₹171',
    sourceUrl: 'https://www.sebi.gov.in/filings/public-issues/apr-2026/onemi-technology-solutions-limited-rhp_102191.html',
  },
  {
    stage: 'listed',
    company: 'Meesho',
    legalName: 'Meesho Limited',
    listedOn: '2025-12-10',
    exchanges: ['NSE', 'BSE'],
    symbol: 'MEESHO',
    issuePriceRs: 111,
    source: 'NSE listing circular, 9 December 2025; issue price ₹111',
  },
  {
    stage: 'listed',
    company: 'Groww',
    legalName: 'Billionbrains Garage Ventures Limited',
    listedOn: '2025-11-12',
    exchanges: ['NSE', 'BSE'],
    symbol: 'GROWW',
    issuePriceRs: 100,
    source: 'NSE listing circular, 11 November 2025; issue price ₹100',
  },

  // ── IPO under way ─────────────────────────────────────────────────────

  // ── Draft prospectus published ────────────────────────────────────────
  {
    stage: 'filed',
    company: 'Navi',
    legalName: 'Navi Limited',
    document: 'Draft prospectus',
    documentDate: '2026-12-10',
    offer: '₹3,000 Cr of new shares',
    note: 'Price band and dates not yet set.',
    source: 'Draft red herring prospectus dated 10 December 2026',
  },
  {
    stage: 'filed',
    company: 'Razorpay',
    legalName: 'Razorpay Software Limited',
    document: 'Updated draft prospectus',
    documentDate: '2026-12-02',
    offer: 'Up to ₹2,700 Cr of new shares, plus up to 30.64 crore existing shares',
    note: 'Price band and dates not yet set.',
    source: 'Updated draft red herring prospectus dated 2 December 2026, on SEBI from 3 December',
  },
  {
    stage: 'filed',
    company: 'PhonePe',
    legalName: 'PhonePe Limited',
    document: 'Updated draft prospectus',
    documentDate: '2026-01-21',
    note: 'An addendum was published on 8 December 2026. Price band and dates not yet set.',
    source: 'Updated draft red herring prospectus dated 21 January 2026; addendum on SEBI, 8 December 2026',
  },
  {
    stage: 'filed',
    company: 'boAt',
    legalName: 'Imagine Marketing Limited',
    document: 'Updated draft prospectus',
    documentDate: '2025-10-28',
    offer: 'Up to ₹500 Cr of new shares, plus up to ₹1,000 Cr sold by existing holders',
    note: 'An earlier draft prospectus (January 2022) was withdrawn. Price band and dates not yet set.',
    source: 'Updated draft red herring prospectus dated 28 October 2025, on SEBI from 29 October 2025',
    sourceUrl: 'https://www.sebi.gov.in/filings/public-issues/oct-2025/imagine-marketing-limited-udrhp_97510.html',
  },
  {
    stage: 'filed',
    company: 'Zepto',
    legalName: 'Zepto Limited',
    document: 'Updated draft prospectus',
    documentDate: '2026-06-08',
    offer: 'Up to ₹8,010 Cr of new shares, plus up to 11.35 crore existing shares',
    note: 'Reports say the IPO was put on hold in August 2026. Price band and dates not yet set.',
    source: 'Updated draft red herring prospectus dated 8 June 2026',
    sourceUrl: 'https://www.sebi.gov.in/filings/public-issues/jun-2026/zepto-limited-udrhp1_101929.html',
  },
]

const BY_COMPANY = new Map(LISTINGS.map((l) => [l.company.toLowerCase(), l]))

export function getListing(company: string | undefined): Listing | undefined {
  return company ? BY_COMPANY.get(company.trim().toLowerCase()) : undefined
}

export function listingsByStage<S extends ListingStage>(stage: S): Extract<Listing, { stage: S }>[] {
  const rows = LISTINGS.filter((l) => l.stage === stage) as Extract<Listing, { stage: S }>[]
  const key = (l: Listing) => (l.stage === 'listed' ? l.listedOn : l.stage === 'ipo' ? l.bidOpen : l.documentDate)
  return rows.sort((a, b) => key(b).localeCompare(key(a)))
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-05-08" → "8 May 2026" (or "8 May" when short). */
export function fmtIso(iso: string, short = false): string {
  const [y, m, d] = iso.split('-').map(Number)
  return short ? `${d} ${MONTHS[m - 1].slice(0, 3)}` : `${d} ${MONTHS[m - 1]} ${y}`
}

/** Short label for a card badge. */
export function badgeLabel(l: Listing): string {
  if (l.stage === 'listed') return 'Listed'
  if (l.stage === 'ipo') return 'IPO'
  return 'IPO filed'
}

/** One plain sentence for an article page or a card's title text. */
export function statusLine(l: Listing): string {
  if (l.stage === 'listed') {
    return `Listed on ${l.exchanges.join(' and ')} since ${fmtIso(l.listedOn)}${l.symbol ? ` (NSE: ${l.symbol})` : ''}${l.issuePriceRs ? `, at an issue price of ₹${l.issuePriceRs}` : ''}.`
  }
  if (l.stage === 'ipo') {
    return `IPO bidding ${fmtIso(l.bidOpen, true)} to ${fmtIso(l.bidClose)}, price band ${l.priceBand}${l.listingDue ? `; listing due ${fmtIso(l.listingDue)}` : ''}.`
  }
  return `${l.document} published ${fmtIso(l.documentDate)}${l.offer ? `: ${l.offer}` : ''}.`
}
