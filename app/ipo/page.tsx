import type { Metadata } from 'next'
import Link from 'next/link'
import { getAllArticles, type ArticleMeta } from '@/lib/articles'
import { getFinancials, onePerCompany } from '@/lib/financials'
import {
  CHECKED_AT,
  LISTINGS,
  fmtIso,
  listingsByStage,
  type Filed,
  type IpoUnderWay,
  type Listed,
  type Listing,
} from '@/lib/listings'
import ListingBadge from '@/components/ListingBadge'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://unpopularvoice.com'
const PAGE_URL = `${SITE_URL}/ipo`

const listed = listingsByStage('listed')
const underWay = listingsByStage('ipo')
const filed = listingsByStage('filed')

export const metadata: Metadata = {
  title: { absolute: 'Startup IPO Tracker India: Listed Startups and DRHP Filings | UnpopularVoice' },
  description: `Which Indian startups have listed and which have published a draft prospectus (DRHP): ${listed.length} listed, ${underWay.length} IPOs under way, ${filed.length} drafts, each with its audited teardown.`,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: 'Indian startup IPOs, read from the prospectus',
    description: `${listed.length} listed, ${underWay.length} IPOs under way, ${filed.length} draft prospectuses. Dated, sourced, and linked to each company's audited teardown.`,
    url: PAGE_URL,
    type: 'website',
  },
}

// ₹ Cr with Indian grouping, sign kept.
function cr(v: number | null | undefined) {
  if (v == null) return null
  const s = `₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`
  return v < 0 ? `-${s}` : s
}

interface Row {
  l: Listing
  teardown?: ArticleMeta // newest article about the company
  figures?: ArticleMeta // the article carrying its audited figures
}

function rows(list: Listing[], all: ArticleMeta[], primary: ArticleMeta[]): Row[] {
  return list.map((l) => {
    const match = (a: ArticleMeta) => a.company.toLowerCase() === l.company.toLowerCase()
    return { l, teardown: all.find(match), figures: primary.find(match) }
  })
}

function Fact({ term, children, wide = false }: { term: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? 'col-span-2' : ''}`}>
      <dt className="font-sans text-[11px] uppercase tracking-wider text-gray-500">{term}</dt>
      <dd className="font-sans text-[15px] font-semibold text-black leading-snug mt-0.5">{children}</dd>
    </div>
  )
}

function Card({ row }: { row: Row }) {
  const { l, teardown, figures } = row
  const f = figures ? getFinancials(figures) : null
  return (
    <li className="flex flex-col bg-white border border-gray-200 rounded-lg p-5 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-serif text-black text-2xl font-bold leading-tight">{l.company}</h3>
        <ListingBadge company={l.company} />
      </div>
      <p className="font-sans text-sm text-gray-500 mt-1">{l.legalName}</p>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 mt-5">
        {l.stage === 'listed' && <ListedFacts l={l} />}
        {l.stage === 'ipo' && <IpoFacts l={l} />}
        {l.stage === 'filed' && <FiledFacts l={l} />}
        {f && f.revenueCr != null && (
          <Fact term={`Revenue ${f.period}`}>{cr(f.revenueCr)}</Fact>
        )}
        {f && f.patCr != null && (
          <Fact term={`${f.patCr < 0 ? 'Loss' : 'Profit'} after tax ${f.period}`}>
            <span className={f.patCr < 0 ? 'text-red-600' : 'text-green-700'}>{cr(f.patCr)}</span>
          </Fact>
        )}
      </dl>

      {l.stage === 'filed' && l.note && <p className="font-sans text-sm text-gray-600 mt-4 leading-relaxed">{l.note}</p>}

      <p className="font-sans text-xs text-gray-500 mt-4 leading-relaxed">
        Source:{' '}
        {l.sourceUrl ? (
          <a href={l.sourceUrl} rel="noopener" className="underline underline-offset-2 hover:text-black">{l.source}</a>
        ) : (
          l.source
        )}
      </p>

      {teardown && (
        <Link
          href={`/${teardown.slug}`}
          className="mt-auto pt-4 inline-flex items-center min-h-[44px] font-sans text-sm font-semibold text-brand-red hover:underline"
        >
          Read the {l.company} teardown <span aria-hidden="true" className="ml-1">→</span>
        </Link>
      )}
    </li>
  )
}

function ListedFacts({ l }: { l: Listed }) {
  return (
    <>
      <Fact term="Listed on">{fmtIso(l.listedOn)}</Fact>
      <Fact term="NSE symbol">{l.symbol}</Fact>
      <Fact term="Issue price">₹{l.issuePriceRs}</Fact>
      <Fact term="Exchanges">{l.exchanges.join(', ')}</Fact>
    </>
  )
}

function IpoFacts({ l }: { l: IpoUnderWay }) {
  return (
    <>
      <Fact term="Bidding">
        {fmtIso(l.bidOpen, true)} to {fmtIso(l.bidClose, true)}
      </Fact>
      <Fact term="Price band">{l.priceBand}</Fact>
      {l.listingDue && <Fact term="Listing due (tentative)">{fmtIso(l.listingDue)}</Fact>}
      {l.issueSize && (
        <Fact term="Issue size" wide>{l.issueSize}</Fact>
      )}
    </>
  )
}

function FiledFacts({ l }: { l: Filed }) {
  return (
    <>
      <Fact term="Document">{l.document}</Fact>
      <Fact term="Dated">{fmtIso(l.documentDate)}</Fact>
      {l.offer && (
        <Fact term="Offer" wide>{l.offer}</Fact>
      )}
    </>
  )
}

function Section({ id, eyebrow, title, intro, list }: { id: string; eyebrow: string; title: string; intro: string; list: Row[] }) {
  if (list.length === 0) return null
  return (
    <section aria-labelledby={id} className="border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-14">
        <p className="font-sans text-brand-red text-xs tracking-[0.25em] uppercase font-bold mb-2">{eyebrow}</p>
        <h2 id={id} className="font-serif text-black text-3xl sm:text-4xl font-bold leading-tight">
          {title}
        </h2>
        <p className="font-sans text-gray-600 text-base leading-relaxed mt-3 max-w-2xl">{intro}</p>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
          {list.map((r) => (
            <Card key={r.l.company} row={r} />
          ))}
        </ul>
      </div>
    </section>
  )
}

const join = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export default function IpoTrackerPage() {
  const all = getAllArticles()
  const primary = onePerCompany(all)
  const listedRows = rows(listed, all, primary)
  const underWayRows = rows(underWay, all, primary)
  const filedRows = rows(filed, all, primary)

  const faqs: [string, string][] = [
    [
      'Which Indian startups covered here have listed on the stock market?',
      `${join(listed.map((l) => `${l.company} (${fmtIso(l.listedOn)})`))}. Each listed on NSE and BSE; the issue price and NSE symbol are on its card.`,
    ],
    [
      'Which startups have published a draft prospectus (DRHP)?',
      `${join(filed.map((l) => l.company))} have published a draft or updated draft prospectus without a price band yet.${underWay.length ? ` ${join(underWay.map((l) => l.company))} ${underWay.length === 1 ? 'has' : 'have'} gone further, to a red herring prospectus with a price band.` : ''}`,
    ],
    [
      'What is a DRHP?',
      'A draft red herring prospectus is the first public version of the document a company files with SEBI before an IPO. It carries restated accounts for three years, the risks, who is selling and what the new money is for, but no price. The red herring prospectus adds the price band and dates; the final prospectus adds the price.',
    ],
    [
      'Where do these figures come from?',
      'Status, dates and prices come from SEBI filings, exchange listing notices and the offer documents themselves. Revenue and profit come from each company\'s audited accounts, the same figures as its teardown. We list only companies we cover, and only documents that are public: a confidential pre-filing is not shown until its draft is published.',
    ],
  ]

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${PAGE_URL}#page`,
        url: PAGE_URL,
        name: 'Indian startup IPO tracker',
        description: 'Indian startups that have listed or published an IPO prospectus, with dates, sources and audited figures.',
        dateModified: CHECKED_AT,
        isPartOf: { '@type': 'WebSite', url: SITE_URL, name: 'UnpopularVoice' },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: LISTINGS.length,
          itemListElement: [...listedRows, ...underWayRows, ...filedRows].map((r, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            ...(r.teardown ? { url: `${SITE_URL}/${r.teardown.slug}` } : {}),
            item: {
              '@type': 'Organization',
              name: r.l.company,
              legalName: r.l.legalName,
              ...(r.l.stage === 'listed' ? { tickerSymbol: `NSE: ${r.l.symbol}` } : {}),
            },
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'IPO tracker', item: PAGE_URL },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  }

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />

      <div className="bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16 grid lg:grid-cols-[1.3fr_1fr] gap-10 lg:gap-16 items-end">
          <div className="min-w-0">
            <p className="font-sans text-brand-red text-xs tracking-[0.25em] uppercase font-bold mb-4">IPO tracker</p>
            <h1 className="font-serif text-white text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05] text-balance">
              Indian startup IPOs, read from the prospectus.
            </h1>
            <p className="font-sans text-white/70 text-lg leading-relaxed mt-5 max-w-xl">
              Which of the startups we cover have listed, which are taking bids and which have published a draft
              prospectus. Every status is dated and sourced, and every company links to its audited teardown.
            </p>
          </div>
          <ul className="grid grid-cols-3 gap-3 min-w-0">
            {[
              [listed.length, 'Listed', '#listed'],
              [underWay.length, 'IPO under way', '#under-way'],
              [filed.length, 'Draft filed', '#filed'],
            ].map(([n, label, href]) => (
              <li key={label as string}>
                <a href={href as string} className="block h-full rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 transition-colors p-3 sm:p-4">
                  <span className="block font-serif text-white text-4xl sm:text-5xl font-bold leading-none">{n}</span>
                  <span className="block font-sans text-white/70 text-[11px] sm:text-xs uppercase tracking-wider mt-2 leading-tight">{label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p className="max-w-7xl mx-auto px-4 sm:px-8 pb-8 font-sans text-white/60 text-sm">
          Last checked <time dateTime={CHECKED_AT}>{fmtIso(CHECKED_AT)}</time>.
        </p>
      </div>

      <div id="under-way" className="scroll-mt-20">
        <Section
          id="under-way-h"
          eyebrow="IPO under way"
          title="Taking bids, or waiting to list"
          intro="The red herring prospectus is out with a price band. Listing dates are the offer timetable's and can move."
          list={underWayRows}
        />
      </div>
      <div id="filed" className="scroll-mt-20">
        <Section
          id="filed-h"
          eyebrow="Draft prospectus (DRHP) published"
          title="Filed, not yet priced"
          intro="The draft carries three years of restated accounts and what the money is for, but no price band or dates yet."
          list={filedRows}
        />
      </div>
      <div id="listed" className="scroll-mt-20">
        <Section
          id="listed-h"
          eyebrow="Listed"
          title="Now trading on NSE and BSE"
          intro="Newest listing first. The issue price is what IPO investors paid; we do not track the share price."
          list={listedRows}
        />
      </div>

      <section aria-labelledby="ipo-faq" className="bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 sm:py-14">
          <h2 id="ipo-faq" className="font-serif text-black text-3xl font-bold leading-tight mb-6">
            Questions about startup IPOs
          </h2>
          <div className="divide-y divide-gray-200 border-y border-gray-200">
            {faqs.map(([q, a]) => (
              <details key={q} className="group py-1">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none min-h-[52px] font-sans text-base font-semibold text-black [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden="true" className="shrink-0 text-gray-500 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="font-sans text-gray-700 text-[15px] leading-relaxed pb-4">{a}</p>
              </details>
            ))}
          </div>
          <p className="font-sans text-sm text-gray-600 mt-6 leading-relaxed">
            See a company missing? Teardowns come first: we add a company here once we have read its accounts.{' '}
            <Link href="/employer-check#request" className="font-semibold text-black underline underline-offset-4 decoration-gray-300 hover:decoration-black">
              Request a company
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  )
}
