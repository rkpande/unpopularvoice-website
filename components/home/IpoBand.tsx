import Link from 'next/link'
import type { ArticleMeta } from '@/lib/articles'
import { fmtIso, listingsByStage, type Listing } from '@/lib/listings'

// The home page's entry to /ipo: who is taking bids, who has filed a draft,
// who listed most recently. Each name opens that company's teardown.
export default function IpoBand({ articles }: { articles: ArticleMeta[] }) {
  const slugFor = (company: string) => articles.find((a) => a.company.toLowerCase() === company.toLowerCase())?.slug
  const underWay = listingsByStage('ipo')
  const filed = listingsByStage('filed')
  const listed = listingsByStage('listed')

  const columns: { title: string; total: number; items: Listing[]; detail: (l: Listing) => string; href: string }[] = [
    {
      title: 'IPO under way',
      total: underWay.length,
      items: underWay,
      href: '/ipo#under-way',
      detail: (l) => (l.stage === 'ipo' ? `Bids ${fmtIso(l.bidOpen, true)} to ${fmtIso(l.bidClose, true)}, ${l.priceBand}` : ''),
    },
    {
      title: 'Draft prospectus filed',
      total: filed.length,
      items: filed,
      href: '/ipo#filed',
      detail: (l) => (l.stage === 'filed' ? `${l.document}, ${fmtIso(l.documentDate)}` : ''),
    },
    {
      title: 'Recently listed',
      total: listed.length,
      items: listed.slice(0, 4),
      href: '/ipo#listed',
      detail: (l) => (l.stage === 'listed' ? `${fmtIso(l.listedOn)}${l.symbol ? `, NSE: ${l.symbol}` : ''}` : ''),
    },
  ]

  return (
    <section aria-labelledby="ipo-band-h" className="bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-16">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-8">
          <div className="max-w-3xl">
            <p className="font-sans text-brand-red text-xs tracking-[0.25em] uppercase font-bold mb-2">IPO tracker</p>
            <h2 id="ipo-band-h" className="font-serif text-black text-3xl sm:text-4xl font-bold leading-tight text-balance">
              Going public? Read the prospectus first.
            </h2>
          </div>
          <Link
            href="/ipo"
            className="inline-flex items-center min-h-[44px] font-sans font-semibold text-brand-red text-sm hover:underline"
          >
            The full IPO tracker <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {columns.map((c) => (
            <div key={c.title} className="border-t-4 border-black border-x border-b border-x-gray-200 border-b-gray-200 rounded-b-lg flex flex-col min-w-0">
              <p className="px-4 pt-4 pb-3 border-b border-gray-100 flex items-baseline justify-between gap-3">
                <span className="font-sans text-[11px] tracking-[0.2em] uppercase font-bold text-black">{c.title}</span>
                <span className="font-serif text-2xl font-bold text-black leading-none">{c.total}</span>
              </p>
              {c.items.length === 0 && (
                <p className="px-4 py-4 flex-1 font-sans text-sm text-gray-600">None right now.</p>
              )}
              <ul className={`px-4 py-2 divide-y divide-gray-100 ${c.items.length ? 'flex-1' : 'hidden'}`}>
                {c.items.map((l) => {
                  const slug = slugFor(l.company)
                  const inner = (
                    <>
                      <span className="block font-serif text-black text-lg font-bold leading-snug group-hover:text-brand-red transition-colors">
                        {l.company}
                      </span>
                      <span className="block font-sans text-sm text-gray-600 leading-snug">{c.detail(l)}</span>
                    </>
                  )
                  return (
                    <li key={l.company}>
                      {slug ? (
                        <Link href={`/${slug}`} className="group block py-2.5">
                          {inner}
                        </Link>
                      ) : (
                        <div className="py-2.5">{inner}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
              <Link
                href={c.href}
                className="px-4 py-3 border-t border-gray-100 inline-flex items-center min-h-[44px] font-sans text-sm font-semibold text-black hover:text-brand-red"
              >
                See all <span aria-hidden="true" className="ml-1">→</span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
