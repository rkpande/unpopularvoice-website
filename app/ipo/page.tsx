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
import { getPipeline, pipelineFor, pipelineOnly, recentlyListed, type PipelineCompany, type PipelinePayload } from '@/lib/ipo-pipeline'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://unpopularvoice.com'
const PAGE_URL = `${SITE_URL}/ipo`

const listed = listingsByStage('listed')
const underWay = listingsByStage('ipo')
const filed = listingsByStage('filed')
// The SEBI list comes from Redis (written by the scheduled scan); the page is
// rebuilt at most every 3 hours, and at once after each scan.
export const revalidate = 10800

function derive(p: PipelinePayload) {
  const curated = LISTINGS.map((l) => l.legalName)
  const queue = pipelineOnly(p, curated)
  const alsoListed = recentlyListed(p, curated)
  const queueTotal = queue.length + LISTINGS.filter((l) => l.stage !== 'listed' && pipelineFor(p, l.legalName)).length
  return { queue, alsoListed, queueTotal }
}

export async function generateMetadata(): Promise<Metadata> {
  const { queueTotal } = derive(await getPipeline())
  return {
  title: { absolute: 'Startup IPO Tracker India: Listed Startups and DRHP Filings | UnpopularVoice' },
  description: `Which Indian startups have listed and which VC-backed startups have filed a draft prospectus (DRHP) with SEBI: ${listed.length} listed, ${queueTotal} VC-backed startups in SEBI's queue, read from SEBI's filings.`,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: 'Indian startup IPOs, read from the prospectus',
    description: `${listed.length} listed, ${underWay.length} IPOs under way, ${queueTotal} VC-backed startups with a prospectus at SEBI. Dated and sourced.`,
    url: PAGE_URL,
    type: 'website',
  },
  }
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
  pipe?: PipelineCompany // its entry in SEBI's queue, for the funds named
}

function rows(list: Listing[], all: ArticleMeta[], primary: ArticleMeta[], p: PipelinePayload): Row[] {
  return list.map((l) => {
    const match = (a: ArticleMeta) => a.company.toLowerCase() === l.company.toLowerCase()
    return { l, teardown: all.find(match), figures: primary.find(match), pipe: l.stage !== 'listed' ? pipelineFor(p, l.legalName) : undefined }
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

      {row.pipe && row.pipe.backers.length > 0 && <Backers names={row.pipe.backers} />}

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

function Backers({ names }: { names: string[] }) {
  return (
    <div className="mt-4">
      <p className="font-sans text-[11px] uppercase tracking-wider text-gray-500">Funds named as shareholders in the prospectus include</p>
      <p className="font-sans text-[15px] text-black leading-snug mt-0.5">{names.join(', ')}</p>
    </div>
  )
}

function QueueCard({ c, teardown }: { c: PipelineCompany; teardown?: ArticleMeta }) {
  return (
    <li className="flex flex-col bg-white border border-gray-200 rounded-lg p-5 min-w-0">
      <h3 className="font-serif text-black text-xl font-bold leading-tight">{teardown ? teardown.company : c.company}</h3>
      {teardown && <p className="font-sans text-sm text-gray-500 mt-1">{c.company}</p>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 mt-4">
        <Fact term="Latest document">{c.document}</Fact>
        <Fact term="Posted on SEBI">{fmtIso(c.posted)}</Fact>
        <Fact term="Incorporated">{c.incorporated}</Fact>
        {c.firstFiled !== c.posted && <Fact term="First filed">{fmtIso(c.firstFiled)}</Fact>}
        {c.issue && <Fact term="Offer" wide>{c.issue}</Fact>}
      </dl>
      <Backers names={c.backers} />
      <div className="mt-auto pt-4 flex flex-wrap gap-x-5">
        <a href={c.sebiUrl} rel="noopener" className="inline-flex items-center min-h-[44px] font-sans text-sm font-semibold text-black underline underline-offset-4 decoration-gray-300 hover:decoration-black">
          The filing on SEBI
        </a>
        {teardown ? (
          <Link href={`/${teardown.slug}`} className="inline-flex items-center min-h-[44px] font-sans text-sm font-semibold text-brand-red hover:underline">
            Read the teardown <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        ) : (
          <Link href="/employer-check#request" className="inline-flex items-center min-h-[44px] font-sans text-sm font-semibold text-brand-red hover:underline">
            Request a teardown <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        )}
      </div>
    </li>
  )
}

function ListedFacts({ l }: { l: Listed }) {
  return (
    <>
      <Fact term="Listed on">{fmtIso(l.listedOn)}</Fact>
      {l.symbol && <Fact term="NSE symbol">{l.symbol}</Fact>}
      {l.issuePriceRs && <Fact term="Issue price">₹{l.issuePriceRs}</Fact>}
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

export default async function IpoTrackerPage() {
  const pipeline = await getPipeline()
  const { queue, alsoListed, queueTotal } = derive(pipeline)
  const all = getAllArticles()
  const primary = onePerCompany(all)
  const listedRows = rows(listed, all, primary, pipeline)
  const underWayRows = rows(underWay, all, primary, pipeline)
  const filedRows = rows(filed, all, primary, pipeline)
  const normName = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\b(limited|ltd|private|pvt|india)\b/g, ' ').replace(/[^a-z0-9]+/g, '')
  const teardownFor = (c: PipelineCompany) =>
    (c.cin ? all.find((a) => a.cin?.toUpperCase() === c.cin) : undefined) ??
    all.find((a) => normName(a.company) === normName(c.company) || (a.company.length > 3 && normName(c.company).startsWith(normName(a.company))))

  const faqs: [string, string][] = [
    [
      'Which Indian startups covered here have listed on the stock market?',
      `${join(listed.map((l) => `${l.company} (${fmtIso(l.listedOn)})`))}. Each listed on NSE and BSE; the issue price and NSE symbol are on its card.`,
    ],
    [
      'Which startups have published a draft prospectus (DRHP)?',
      `${join(filed.map((l) => l.company))} have published a draft or updated draft prospectus without a price band yet.${underWay.length ? ` ${join(underWay.map((l) => l.company))} ${underWay.length === 1 ? 'has' : 'have'} gone further, to a red herring prospectus with a price band.` : ''}`,
    ],
    ...(queue.length
      ? ([
          [
            'Which VC-backed startups have filed for an IPO with SEBI?',
            `In the last 18 months: ${join(queue.map((c) => c.company))}${filed.length + underWay.length ? `, besides ${join([...underWay, ...filed].map((l) => l.company))}` : ''}. Each was incorporated in 2005 or later, and its prospectus names two venture funds as shareholders, or one selling shares in the IPO. The list is read from SEBI's own filings; NSE's list of equities shows which have since listed.`,
          ],
        ] as [string, string][])
      : []),
    [
      'What is a DRHP?',
      'A draft red herring prospectus is the first public version of the document a company files with SEBI before an IPO. It carries restated accounts for three years, the risks, who is selling and what the new money is for, but no price. The red herring prospectus adds the price band and dates; the final prospectus adds the price.',
    ],
    [
      'Where do these figures come from?',
      'Status, dates and prices come from SEBI filings, exchange listing notices and the offer documents themselves. Revenue and profit come from each company\'s audited accounts, the same figures as its teardown. The list of startups in SEBI\'s queue is built from SEBI\'s list of draft offer documents: each new prospectus is read, and a company is included when it was incorporated in 2005 or later and its prospectus names two venture funds as shareholders, or one selling shares in the IPO. Private equity funds are shown but do not count on their own. Only public documents count: a confidential pre-filing is not shown until its draft is published.',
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
          numberOfItems: LISTINGS.length + queue.length,
          itemListElement: [
            ...[...listedRows, ...underWayRows, ...filedRows].map((r) => ({
              ...(r.teardown ? { url: `${SITE_URL}/${r.teardown.slug}` } : {}),
              item: {
                '@type': 'Organization',
                name: r.l.company,
                legalName: r.l.legalName,
                ...(r.l.stage === 'listed' && r.l.symbol ? { tickerSymbol: `NSE: ${r.l.symbol}` } : {}),
              },
            })),
            ...queue.map((c) => ({
              url: c.sebiUrl,
              item: { '@type': 'Organization', name: c.company, legalName: c.company, foundingDate: String(c.incorporated) },
            })),
          ].map((e, i) => ({ '@type': 'ListItem', position: i + 1, ...e })),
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
              Which startups have listed, which are taking bids, and every VC-backed startup that has filed a
              prospectus with SEBI, read from SEBI&apos;s own filings every day. Every status is dated and sourced.
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-3 min-w-0">
            {[
              [listed.length, 'Listed', '#listed'],
              [underWay.length, 'IPO under way', '#under-way'],
              [filed.length, 'Draft filed, with teardown', '#filed'],
              [queueTotal, "VC-backed in SEBI's queue", '#queue'],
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
          Listings last checked <time dateTime={CHECKED_AT}>{fmtIso(CHECKED_AT)}</time>. SEBI&apos;s filings last read{' '}
          <time dateTime={pipeline.checkedAt}>{fmtIso(pipeline.checkedAt)}</time>.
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
      {queue.length > 0 && (
        <section id="queue" aria-labelledby="queue-h" className="scroll-mt-20 border-b border-gray-100 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-14">
            <p className="font-sans text-brand-red text-xs tracking-[0.25em] uppercase font-bold mb-2">In SEBI&apos;s queue</p>
            <h2 id="queue-h" className="font-serif text-black text-3xl sm:text-4xl font-bold leading-tight">
              Every VC-backed startup that has filed to go public
            </h2>
            <p className="font-sans text-gray-600 text-base leading-relaxed mt-3 max-w-2xl">
              Read from SEBI&apos;s list of draft offer documents every day, covering the last 18 months. A company
              is here when its prospectus says it was incorporated in 2005 or later and names two venture funds as
              shareholders, or one selling shares in the IPO. The funds shown are the ones the prospectus names.
              Newest filing first.
            </p>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
              {queue.map((c) => (
                <QueueCard key={c.key} c={c} teardown={teardownFor(c)} />
              ))}
            </ul>
          </div>
        </section>
      )}
      <div id="listed" className="scroll-mt-20">
        <Section
          id="listed-h"
          eyebrow="Listed"
          title="Now trading on NSE and BSE"
          intro="Newest listing first. The issue price is what IPO investors paid; we do not track the share price."
          list={listedRows}
        />
        {alsoListed.length > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-8 pb-12 sm:pb-14 -mt-4">
            <h3 className="font-serif text-black text-2xl font-bold leading-tight">Also listed: other VC-backed startups that filed with SEBI</h3>
            <p className="font-sans text-gray-600 text-sm leading-relaxed mt-2 max-w-2xl">
              Filed with SEBI in the last 18 months and now on NSE&apos;s list of equities. Funds are the ones the prospectus names as shareholders.
            </p>
            <ul className="sm:hidden mt-5 divide-y divide-gray-200 border-y border-gray-200">
              {alsoListed.map((c) => {
                const t = teardownFor(c)
                return (
                  <li key={c.key} className="py-3">
                    {t ? (
                      <Link href={`/${t.slug}`} className="font-sans text-base font-semibold text-black underline underline-offset-2 decoration-gray-300">{t.company}</Link>
                    ) : (
                      <a href={c.sebiUrl} rel="noopener" className="font-sans text-base font-semibold text-black underline underline-offset-2 decoration-gray-300">{c.company}</a>
                    )}
                    <p className="font-sans text-sm text-gray-700 mt-1">
                      Listed {fmtIso(c.listed!.listedOn)}, NSE: {c.listed!.symbol}
                    </p>
                    <p className="font-sans text-sm text-gray-600 mt-0.5">Funds named: {c.backers.join(', ')}</p>
                  </li>
                )
              })}
            </ul>
            <div className="hidden sm:block overflow-x-auto mt-5 border border-gray-200 rounded-lg">
              <table className="w-full min-w-[560px] font-sans text-sm">
                <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wider text-gray-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Company</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Listed on</th>
                    <th scope="col" className="px-4 py-3 font-semibold">NSE symbol</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Funds named</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {alsoListed.map((c) => {
                    const t = teardownFor(c)
                    return (
                    <tr key={c.key}>
                      <th scope="row" className="px-4 py-3 text-left font-semibold text-black">
                        {t ? (
                          <Link href={`/${t.slug}`} className="underline underline-offset-2 decoration-gray-300 hover:decoration-black">{t.company}</Link>
                        ) : (
                          <a href={c.sebiUrl} rel="noopener" className="underline underline-offset-2 decoration-gray-300 hover:decoration-black">{c.company}</a>
                        )}
                      </th>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-800">{fmtIso(c.listed!.listedOn)}</td>
                      <td className="px-4 py-3 text-gray-800">{c.listed!.symbol}</td>
                      <td className="px-4 py-3 text-gray-700">{c.backers.join(', ')}</td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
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
            Want the accounts behind a filing read line by line? Teardowns come first for the companies readers ask about.{' '}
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
