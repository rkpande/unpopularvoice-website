import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { MDXRemote } from 'next-mdx-remote/rsc'
import rehypeSlug from 'rehype-slug'
import rehypeFigures from '@/lib/rehypeFigures'
import remarkGfm from 'remark-gfm'
import ArticleTOC from '@/components/mdx/ArticleTOC'

// ISR: generate on first request, cache for 24h, avoids SSG build-time MDX issues while still serving from CDN
export const revalidate = 86400
import { getAllArticles, getArticleBySlug, formatDisplayDate, parseUpdatedAt, bestMetaDescription } from '@/lib/articles'
import { sectorSlug, primarySector, getArticlesBySector } from '@/lib/sectors'
import { getAuthor, getPrimaryAuthor } from '@/lib/authors'
import { lastModified, bylineCorrection } from '@/lib/corrections'
import { signTone, toneText } from '@/lib/tone'
import CorrectionsNote from '@/components/CorrectionsNote'
import StickySubscribe from '@/components/StickySubscribe'
import { getAllComparisons } from '@/lib/comparisons'
import { employerFaq } from '@/lib/employer'
import InvestorPanel from '@/components/InvestorPanel'
import { peerBenchmark } from '@/lib/financials'
import ArticleSubscribe from '@/components/ArticleSubscribe'
import ArticleContents from '@/components/ArticleContents'
import ReadingProgress from '@/components/ReadingProgress'
import ArticleContentsButton from '@/components/ArticleContentsButton'
import { getArticleToc } from '@/lib/toc'
import Link from 'next/link'
import FinancialTable from '@/components/mdx/FinancialTable'
import RealityScore from '@/components/mdx/RealityScore'
import InsightBox from '@/components/mdx/InsightBox'
import ChartBlock from '@/components/mdx/ChartBlock'
import KeyMetrics from '@/components/mdx/KeyMetrics'
import Assumptions from '@/components/mdx/Assumptions'
import CenterpieceTable from '@/components/mdx/CenterpieceTable'
import SignatureLine from '@/components/mdx/SignatureLine'
import ArticleImage from '@/components/mdx/ArticleImage'
import ArticleTimeline from '@/components/mdx/ArticleTimeline'
import PullQuote from '@/components/mdx/PullQuote'
import RelatedArticles from '@/components/mdx/RelatedArticles'
import EmployerScore from '@/components/mdx/EmployerScore'
import Predictions from '@/components/mdx/Predictions'
import TakeawayCard from '@/components/mdx/TakeawayCard'
import ContrastRow from '@/components/mdx/ContrastRow'
import VersusBlock from '@/components/mdx/VersusBlock'
import SplitView from '@/components/mdx/SplitView'
import JargonKey from '@/components/mdx/JargonKey'
import { ProseTable, ProseCell } from '@/components/mdx/ProseTable'
import VideoEmbed from '@/components/mdx/VideoEmbed'
import BridgeChart from '@/components/mdx/BridgeChart'
import GapChart from '@/components/mdx/GapChart'
import { companyLd, sourceLd } from '@/lib/entity-ld'
import ListingBadge from '@/components/ListingBadge'
import { getListing, statusLine } from '@/lib/listings'
import FaqAnswer, { faqPlain } from '@/components/FaqAnswer'


// Hero figures never wrap (a lone "Cr" on its own line misreads). On phones a
// tile in the two-column grid is about 165px wide, so long figures step down a
// size; a tile that spans the full row keeps the large size.
function heroSize(value: string, i: number, n: number): string {
  const spansRow = n % 2 === 1 && i === 0
  const len = String(value).length
  const phone = spansRow || len <= 9 ? 'text-[1.75rem]' : len <= 11 ? 'text-[1.45rem]' : 'text-[1.25rem]'
  // From md up the tiles share one row (3 or 4 across the article column).
  const wide = len <= 9 || n <= 2 ? 'md:text-[2rem]' : len <= 11 ? 'md:text-[1.75rem]' : len <= 13 ? 'md:text-[1.5rem]' : 'md:text-[1.3rem]'
  return `${phone} ${wide}`
}

const mdxComponents = {
  FinancialTable,
  RealityScore,
  InsightBox,
  ChartBlock,
  KeyMetrics,
  Assumptions,
  CenterpieceTable,
  SignatureLine,
  ArticleImage,
  ArticleTimeline,
  PullQuote,
  RelatedArticles,
  EmployerScore,
  Predictions,
  TakeawayCard,
  ContrastRow,
  VersusBlock,
  SplitView,
  JargonKey,
  VideoEmbed,
  BridgeChart,
  GapChart,
  table: ProseTable,
  td: ProseCell,
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://unpopularvoice.com'

// An empty list keeps pages out of the build (MDX compiles on first request)
// but makes the route cacheable: each article is rendered once, served from the
// CDN and refreshed by `revalidate`. Without this the route rendered on every
// request with no-store headers.
export async function generateStaticParams() {
  return []
}

export async function generateMetadata(
  props: {
    params: Promise<{ slug: string }>
  }
): Promise<Metadata> {
  const params = await props.params;
  const article = getArticleBySlug(params.slug)
  if (!article) return {}

  const ogImageUrl = `${SITE_URL}/og?title=${encodeURIComponent(article.title)}&company=${encodeURIComponent(article.company)}&sector=${encodeURIComponent(article.sector)}`
  const canonicalUrl = `${SITE_URL}/${article.slug}`
  const desc = bestMetaDescription(article)

  // Search results show about 60 characters, so the title tag is the short
  // search title (company, year, what the page answers); shares keep the
  // editorial headline in openGraph and twitter below.
  const searchTitle = article.seoTitle && article.seoTitle.length <= 65 ? { absolute: article.seoTitle } : article.title

  return {
    title: searchTitle,
    description: desc,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: article.title,
      description: desc,
      url: canonicalUrl,
      type: 'article',
      publishedTime: parseUpdatedAt(article.publishedAt ?? article.updatedAt).toISOString(),
      modifiedTime: lastModified(article.updatedAt, article.corrections).toISOString(),
      authors: [((article.author && getAuthor(article.author)) || getPrimaryAuthor()).name],
      tags: [article.sector, article.company, 'Indian startups', 'financial analysis'],
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: desc,
      images: [ogImageUrl],
    },
  }
}

export default async function ArticlePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const article = getArticleBySlug(params.slug)
  if (!article) notFound()
  const listing = getListing(article.company)

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: primarySector(article.sector), item: `${SITE_URL}/sector/${sectorSlug(primarySector(article.sector))}` },
      { '@type': 'ListItem', position: 3, name: article.company, item: `${SITE_URL}/${article.slug}` },
    ],
  }

  const canonical = `${SITE_URL}/${article.slug}`
  const ogImage = `${SITE_URL}/og?title=${encodeURIComponent(article.title)}&company=${encodeURIComponent(article.company)}&sector=${encodeURIComponent(article.sector)}`
  const sectorName = primarySector(article.sector)
  // FAQs are shown on the page and marked up from the same list, so the
  // structured data always matches what a reader can see.
  const empFaq = employerFaq(article)
  const faqs = [...(article.faqItems ?? []), ...(empFaq ? [empFaq] : [])]
  const bench = peerBenchmark(article, getAllArticles(), (x) => primarySector(x.sector), (sec) => `/sector/${sectorSlug(sec)}`)
  const matchups = getAllComparisons().filter((c) => [c.companyA, c.companyB, c.companyC].includes(article.slug))
  const isoDate = parseUpdatedAt(article.updatedAt).toISOString()
  const modifiedIso = lastModified(article.updatedAt, article.corrections).toISOString()
  const latestCorrection = bylineCorrection(article.updatedAt, article.corrections)
  // Job seekers come for the employer read; give them a jump to it from the byline.
  const hasEmployerSignal = article.content.includes('<EmployerScore')
  const toc = getArticleToc(article.content)

  // Same-sector reading: 4 most recent articles about other companies. Pieces on
  // the same company are listed separately so the sector block always widens.
  const sameCompany = getAllArticles().filter((a) => a.company === article.company && a.slug !== article.slug)
  // Read-next links rotate through a fixed order rather than always showing the
  // newest pieces, so every teardown is linked from about four peers (older
  // ones were otherwise only reachable from index pages). Same sector first;
  // small sectors are topped up from the rest of the site.
  const cyclic = <T extends { slug: string }>(list: T[]): T[] => {
    const sorted = [...list].sort((x, y) => x.slug.localeCompare(y.slug))
    const at = sorted.findIndex((x) => x.slug > article.slug)
    const start = at === -1 ? 0 : at
    return [...sorted.slice(start), ...sorted.slice(0, start)]
  }
  const eligible = (a: { slug: string; company: string }) => a.slug !== article.slug && a.company !== article.company
  const sectorPicks = cyclic(getArticlesBySector(sectorName).filter(eligible)).slice(0, 4)
  const fill = cyclic(getAllArticles().filter((a) => eligible(a) && !sectorPicks.some((p) => p.slug === a.slug)))
  const relatedArticles = [...sectorPicks, ...fill].slice(0, 4)
  const relatedAllSector = sectorPicks.length === relatedArticles.length

  const author = (article.author && getAuthor(article.author)) || getPrimaryAuthor()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: bestMetaDescription(article),
    image: [{ '@type': 'ImageObject', url: ogImage, width: 1200, height: 630 }],
    author: {
      '@type': 'Person',
      '@id': `${SITE_URL}/author/${author.slug}#person`,
      name: author.name,
      url: `${SITE_URL}/author/${author.slug}`,
      jobTitle: author.role,
    },
    publisher: { '@id': `${SITE_URL}/#organization` },
    datePublished: parseUpdatedAt(article.publishedAt ?? article.updatedAt).toISOString(),
    dateModified: modifiedIso,
    url: canonical,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    about: companyLd(article.company, article.cin),
    ...(article.dataSource ? { isBasedOn: sourceLd(article.dataSource, article.company, article.cin) } : {}),
    articleSection: sectorName,
    inLanguage: 'en-IN',
    isAccessibleForFree: true,
    keywords: [article.sector, article.company, 'Indian startups', 'financial analysis', 'audited financials'].join(', '),
  }

  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {faqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: faqs.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: { '@type': 'Answer', text: faqPlain(item.a) },
              })),
            }),
          }}
        />
      )}
      {/* Visible breadcrumb — mirrors BreadcrumbList JSON-LD for Google rich-result compliance */}
      <nav aria-label="Breadcrumb" className="bg-gray-50 border-b border-gray-200 border-l-4 border-l-brand-red">
        <ol className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-xs text-gray-500">
          <li>
            <a href="/" className="hover:text-black transition-colors">Home</a>
          </li>
          <li aria-hidden="true"><span>/</span></li>
          <li>
            <a
              href={`/sector/${sectorSlug(sectorName)}`}
              className="hover:text-black transition-colors uppercase tracking-wide"
            >
              {sectorName}
            </a>
          </li>
          <li aria-hidden="true"><span>/</span></li>
          <li className="font-bold text-brand-red uppercase tracking-wide">{article.company}</li>
          <li className="hidden sm:inline" aria-hidden="true"><span>/</span></li>
          <li className="hidden sm:inline min-w-0 truncate max-w-[44ch]" title={article.dataSource}>Source: {article.dataSource}</li>
          <li className="ml-auto shrink-0">
            {latestCorrection ? (
              <a href="#corrections" className="hover:text-black underline-offset-4 hover:underline">
                Corrected: <time dateTime={modifiedIso}>{latestCorrection[0]}</time>
              </a>
            ) : (
              <>Updated: <time dateTime={isoDate}>{formatDisplayDate(article.updatedAt)}</time></>
            )}
          </li>
        </ol>
      </nav>

      {/* Headline block, fused with hero numbers into one unit */}
      <div className="article-col pt-14 pb-0">
        <div className="w-12 h-1 bg-brand-red mb-8" />
        {listing && (
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 mb-5 font-sans text-sm text-gray-600 leading-snug">
            <ListingBadge company={article.company} />
            <span>
              {statusLine(listing)}{' '}
              <a href="/ipo" className="font-semibold text-black underline underline-offset-4 decoration-gray-300 hover:decoration-black">
                See the IPO tracker
              </a>
            </span>
          </p>
        )}
        <h1 className="font-serif text-black text-[2.5rem] sm:text-5xl font-bold leading-[1.1] mb-8">
          {article.title}
        </h1>

        {/* Hero numbers, part of the headline, not a separate section */}
        {article.heroNumbers && article.heroNumbers.length > 0 && (
          <div
            className="grid grid-cols-2 md:grid-cols-[var(--hero-cols)] gap-x-6 gap-y-6 border-t border-gray-100 pt-7 pb-8 mb-0"
            style={{ ['--hero-cols' as string]: `repeat(${article.heroNumbers.length}, minmax(0, 1fr))` }}
          >
            {article.heroNumbers.map(({ value, label }, i) => (
              <div
                key={i}
                className={`${i < article.heroNumbers!.length - 1 ? 'md:border-r md:border-gray-100 md:pr-6' : ''} ${
                  i === 0 && article.heroNumbers!.length % 2 === 1 ? 'col-span-2 md:col-span-1' : ''
                }`}
              >
                <div className={`font-serif ${heroSize(value, i, article.heroNumbers!.length)} font-bold leading-none mb-2 whitespace-nowrap ${toneText[signTone(value, label)]}`}>
                  {value}
                </div>
                <div className="font-sans text-xs text-gray-500 uppercase tracking-wider leading-snug">
                  {label}
                </div>
              </div>
            ))}
          </div>
        )}

        {article.leadChart && (
          <div className="border-t border-gray-100 -mb-2">
            <GapChart {...article.leadChart} />
          </div>
        )}

        {article.tldr && article.tldr.length > 0 && (
          <ul className="border-t border-gray-100 pt-6 pb-7 space-y-3 list-disc pl-5 marker:text-gray-500 font-sans text-[1.0625rem] leading-relaxed text-gray-800">
            {article.tldr.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-gray-100 pt-4 pb-6">
          <span className="font-sans text-sm text-gray-600" rel="author">
            By{' '}
            <Link
              href={`/author/${author.slug}`}
              className="font-semibold text-black hover:text-brand-red transition-colors"
            >
              {author.name}
            </Link>
          </span>
          <span className="font-sans text-gray-500 text-sm whitespace-nowrap">
            {hasEmployerSignal && (
              <>
                <a href="#employer-signal" className="text-black underline underline-offset-4 decoration-gray-300 hover:decoration-black">
                  Employer signal
                </a>
                <span aria-hidden="true"> · </span>
              </>
            )}
            {article.readTime} read
          </span>
        </div>

        <ArticleContents items={toc} />

      </div>

      {/* Sticky TOC, floats on right, desktop only */}
      <ArticleTOC />
      <ReadingProgress targetId="article-body" />
      <ArticleContentsButton items={toc} targetId="article-body" />
      <StickySubscribe bodyId="article-body" targetId="article-subscribe" />

      {/* MDX content, CenterpieceTable black header continues right off the author bar */}
      <div className="article-col pb-16 pt-0">
        <div id="article-body" className="prose prose-lg max-w-none font-sans">
          <MDXRemote
            source={article.content}
            components={mdxComponents}
            options={{ blockJS: false, mdxOptions: { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSlug, rehypeFigures] } }}
          />
        </div>
        <CorrectionsNote corrections={article.corrections} />
        <InvestorPanel article={article} bench={bench} />
        {matchups.length > 0 && (
          <div className="not-prose mt-12 space-y-3">
            {matchups.map((c) => (
              <Link
                key={c.slug}
                href={`/compare/${c.slug}`}
                className="group block rounded-lg bg-black p-5 sm:p-6 hover:bg-gray-900 transition-colors"
              >
                <p className="font-sans text-[11px] tracking-[0.2em] uppercase font-bold text-brand-red mb-2">The matchup</p>
                <p className="font-serif text-white text-xl sm:text-2xl font-bold leading-snug text-balance group-hover:underline underline-offset-4 decoration-white/40">
                  {c.title}
                </p>
                <p className="mt-2 font-sans text-sm text-white/70 leading-relaxed">{c.thesis}</p>
                <p className="mt-3 font-sans text-sm font-semibold text-white">
                  Read the comparison <span aria-hidden="true">→</span>
                </p>
              </Link>
            ))}
          </div>
        )}
        {faqs.length > 0 && (
          <section aria-labelledby="questions-h" className="not-prose mt-12">
            <h2 id="questions-h" className="font-serif text-black text-2xl font-bold mb-2">Questions about {article.company}</h2>
            <div className="border-t border-gray-200">
              {faqs.map((item) => (
                <details key={item.q} className="group border-b border-gray-200">
                  <summary className="flex items-start justify-between gap-4 cursor-pointer list-none min-h-[48px] py-3 [&::-webkit-details-marker]:hidden">
                    <span className="font-sans text-base font-semibold text-black leading-snug">{item.q}</span>
                    <span aria-hidden="true" className="shrink-0 mt-0.5 font-sans text-lg text-gray-500 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-4 pr-8 font-sans text-base text-gray-700 leading-relaxed"><FaqAnswer text={item.a} /></p>
                </details>
              ))}
            </div>
            <p className="mt-4 font-sans text-sm text-gray-600">
              Want the accounts of a company we have not covered?{' '}
              <Link href="/employer-check#request" className="inline-flex items-center min-h-[44px] font-semibold text-black underline underline-offset-4 hover:text-brand-red">
                Request it
              </Link>
            </p>
            <p className="font-sans text-sm text-gray-600">
              <Link href="/ai" className="inline-flex items-center min-h-[44px] font-semibold text-black underline underline-offset-4 hover:text-brand-red">
                Ask your AI about {article.company}&apos;s audited numbers
              </Link>
            </p>
          </section>
        )}
        <ArticleSubscribe company={article.company} />
        <div className="not-prose pt-6 mt-12 border-t border-gray-200">
          <p className="font-sans text-sm font-semibold text-black mb-3">Share this teardown</p>
          <div className="flex flex-wrap gap-2">
            {[
              ['WhatsApp', `https://api.whatsapp.com/send?text=${encodeURIComponent(`${article.title} ${SITE_URL}/${article.slug}`)}`],
              ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${SITE_URL}/${article.slug}`)}`],
              ['X', `https://twitter.com/intent/tweet?url=${encodeURIComponent(`${SITE_URL}/${article.slug}`)}&text=${encodeURIComponent(article.title)}`],
            ].map(([label, href]) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full border border-gray-300 font-sans text-sm font-semibold text-black hover:border-black transition-colors"
              >
                {label === 'X' ? 'Share on X' : `Share on ${label}`}
              </a>
            ))}
          </div>
        </div>

      </div>

      {/* About the author, E-E-A-T signal + secondary internal link to author page */}
      <div className="border-t border-gray-100 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10">
          <p className="font-sans text-brand-red text-[10px] tracking-[0.25em] uppercase font-bold mb-3">
            About the author
          </p>
          <p className="font-serif text-black text-xl font-bold mb-1">
            <Link href={`/author/${author.slug}`} className="hover:text-brand-red transition-colors">
              {author.name}
            </Link>
          </p>
          <p className="font-sans text-gray-500 text-xs mb-3">{author.role}</p>
          <p className="font-sans text-gray-700 text-sm leading-relaxed">{author.bio}</p>
        </div>
      </div>

      {sameCompany.length > 0 && (
        <div className="border-t border-gray-100 bg-white">
          <div className="max-w-3xl mx-auto px-6 sm:px-8 py-10">
            <h2 className="font-serif text-black text-2xl font-bold mb-4">More on {article.company}</h2>
            <ul className="divide-y divide-gray-100 border-y border-gray-100">
              {sameCompany.map((rel) => (
                <li key={rel.slug}>
                  <Link href={`/${rel.slug}`} className="group flex items-baseline justify-between gap-4 py-3">
                    <span className="font-serif text-black text-base font-bold leading-snug group-hover:text-brand-red transition-colors">
                      {rel.title}
                    </span>
                    <span className="font-sans text-xs text-gray-500 shrink-0">{rel.readTime} read</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Auto-related articles — same sector, drives internal linking + gives Google topic-cluster signals */}
      {relatedArticles.length > 0 && (
        <div className="border-t border-gray-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
            <div className="flex items-baseline justify-between mb-6 flex-wrap gap-2">
              <h2 className="font-serif text-black text-2xl font-bold">{relatedAllSector ? `More ${sectorName} teardowns` : 'Read next'}</h2>
              <Link
                href={`/sector/${sectorSlug(sectorName)}`}
                className="font-sans text-sm font-semibold text-brand-red hover:underline shrink-0"
              >
                All {sectorName} articles <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {relatedArticles.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/${rel.slug}`}
                  className="group block border border-gray-200 rounded-lg p-5 hover:border-black transition-colors"
                >
                  <p className="font-sans text-[10px] tracking-[0.2em] uppercase font-bold text-brand-red mb-2">
                    {rel.company}
                  </p>
                  <p className="font-serif text-black text-base font-bold leading-snug mb-2 group-hover:text-brand-red transition-colors line-clamp-3">
                    {rel.title}
                  </p>
                  <p className="font-sans text-xs text-gray-500">{rel.readTime} read</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  )
}
