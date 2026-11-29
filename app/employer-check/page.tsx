import type { Metadata } from 'next'
import Link from 'next/link'
import { getAllArticles } from '@/lib/articles'
import { onePerCompany, bufferMonths, isProfitable, THIN_BUFFER_MONTHS } from '@/lib/financials'
import { primarySector } from '@/lib/sectors'
import { firstSentence } from '@/lib/articles'
import EmployerSearchGrid, { type EmployerRow } from '@/components/browse/EmployerSearchGrid'
import SubscribeForm from '@/components/home/SubscribeForm'
import RequestCompany from '@/components/RequestCompany'

const SITE_URL = 'https://unpopularvoice.com'

export function generateMetadata(): Metadata {
  const n = onePerCompany(getAllArticles()).filter((a) => a.employerScore).length
  const description = `Is an Indian startup safe to join? Profit, cash, debt and how long the money lasts for ${n} startups, read from their audited accounts. Check before you sign.`
  return {
    title: { absolute: 'Is this startup safe to join? Employer Check | UnpopularVoice' },
    description,
    alternates: { canonical: `${SITE_URL}/employer-check` },
    openGraph: { title: 'Is this startup safe to join?', description, url: `${SITE_URL}/employer-check`, type: 'website' },
  }
}

const RATINGS: [EmployerRow['ratings'][number][0], string][] = [
  ['growthMomentum', 'Growth'],
  ['stability', 'Stability'],
  ['profitability', 'Profitability'],
  ['fundingDependence', 'Needs investor money'],
  ['careerUpside', 'Career upside'],
]

export default function EmployerCheckPage() {
  const companies = onePerCompany(getAllArticles()).filter((a) => a.employerScore)
  const rows: EmployerRow[] = companies.map((a) => {
    const es = a.employerScore!
    const profitable = isProfitable(a)
    return {
      slug: a.slug,
      company: a.company,
      sector: primarySector(a.sector),
      verdict: es.verdict,
      summary: es.summary || firstSentence(es.notes),
      notes: es.notes,
      ratings: RATINGS.map(([k, label]) => [k, label, String(es[k])]),
      bufferMonths: profitable ? null : bufferMonths(a),
      profitable,
    }
  })
  const sectors = Array.from(new Set(rows.map((r) => r.sector))).sort()
  const thin = rows
    .filter((r) => r.bufferMonths != null && r.bufferMonths < THIN_BUFFER_MONTHS)
    .sort((x, y) => (x.bufferMonths ?? 0) - (y.bufferMonths ?? 0))
  const counts = {
    profitable: rows.filter((r) => r.profitable).length,
    solid: rows.filter((r) => r.verdict === 'solid').length,
  }

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'How do I check if a startup is financially safe to join?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Read its latest audited accounts: is it profitable, how much cash and net worth it has against its yearly loss, how much it borrows, and whether payroll is growing or being cut. Employer Check does this for each company and gives a Solid, Watch or Caution verdict.',
        },
      },
      {
        '@type': 'Question',
        name: 'What does "net worth covers N months of losses" mean?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Closing net worth divided by the latest yearly loss, from the audited accounts. It is a ratio at year-end, not a countdown: money raised after the year closed, parent support or a smaller loss all change it.',
        },
      },
    ],
  }

  return (
    <div className="min-h-[calc(100vh-72px)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />

      {/* Hero: the question, then the search, on the first phone screen */}
      <div className="bg-black">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-10 sm:pt-16 pb-10">
          <div className="w-12 h-1 bg-brand-red mb-6" />
          <h1 className="font-serif text-white text-4xl sm:text-6xl font-bold leading-[1.05] text-balance">
            Is this startup safe to join?
          </h1>
          <p className="mt-4 font-sans text-white/70 text-lg leading-relaxed max-w-2xl">
            What the audited accounts say about {rows.length} Indian startups as employers: profit, cash, debt and how long the
            money lasts. Read it before you sign the offer.
          </p>
          <p className="mt-4 font-sans text-sm text-white/60">
            {counts.profitable} profitable · {thin.length} with less than a year of losses covered ·{' '}
            <Link href="/methodology" className="underline underline-offset-4 hover:text-white">How we score</Link>
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-8 -mt-6 sm:-mt-7 pb-14">
        <EmployerSearchGrid rows={rows} sectors={sectors} />
      </div>

      <section id="request" aria-label="Request a company" className="max-w-5xl mx-auto px-4 sm:px-8 pb-14 scroll-mt-24">
        <RequestCompany />
      </section>

      {/* Where the money runs out first */}
      {thin.length > 0 && (
        <section aria-labelledby="thin-h" className="bg-red-50 border-y border-red-100">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 py-12">
            <h2 id="thin-h" className="font-serif text-black text-3xl font-bold leading-tight text-balance">
              {thin.length} companies whose net worth covers less than a year of losses
            </h2>
            <p className="mt-3 font-sans text-base text-black/70 leading-relaxed max-w-2xl">
              Net worth at year-end divided by the latest yearly loss. Money raised since, parent support or a smaller loss
              change it, so ask about it in the interview rather than reading it as a deadline.
            </p>
            <ol className="mt-6 divide-y divide-red-100 border-y border-red-100">
              {thin.map((r) => (
                <li key={r.slug}>
                  <Link href={`/${r.slug}`} className="group flex items-center justify-between gap-4 min-h-[56px] py-2">
                    <span>
                      <span className="block font-serif text-lg font-bold text-black group-hover:text-brand-red">{r.company}</span>
                      <span className="block font-sans text-sm text-black/60">{r.sector}</span>
                    </span>
                    <span className="shrink-0 font-serif text-xl font-bold text-red-600">{r.bufferMonths} months</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* How to read a company, folded */}
      <section aria-labelledby="read-h" className="bg-gray-50 border-b border-gray-100">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12">
          <h2 id="read-h" className="font-serif text-black text-3xl font-bold leading-tight">Four things to check before you join</h2>
          <div className="mt-6 border-t border-gray-200">
            {[
              ['Is it profitable?', 'Profit after tax in the latest audited year, and whether losses are narrowing or widening. Profit is not cash, so each teardown shows cash from operations too.'],
              ['How long does the money last?', 'For loss-making companies: net worth divided by the yearly loss. Three years or more is comfortable; under a year is worth asking about. It is a ratio at year-end, not a countdown.'],
              ['Is payroll growing or being cut?', 'The year-on-year change in employee costs. Rising usually means hiring or raises; falling can mean cuts or a pay freeze.'],
              ['Does it depend on investors?', 'How much of the business runs on money raised rather than money earned. High dependence means the next funding round matters to your job.'],
            ].map(([q, a]) => (
              <details key={q} className="group border-b border-gray-200">
                <summary className="flex items-center justify-between gap-4 min-h-[52px] cursor-pointer list-none font-sans text-base font-semibold text-black [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden="true" className="text-gray-500 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pb-4 font-sans text-base text-gray-700 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 font-sans text-sm text-gray-600 leading-relaxed">
            This page reads audited finances only: not culture, pay, management or day-to-day work. The latest accounts are
            usually 6 to 18 months old, so a funding round or restructuring since then will not show yet. UnpopularVoice
            has no commercial relationship with any company here.{' '}
            <Link href="/methodology" className="font-semibold text-black underline underline-offset-4 hover:text-brand-red">
              Full methodology
            </Link>
          </p>
        </div>
      </section>

      <section aria-labelledby="sub-h" className="bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12">
          <h2 id="sub-h" className="font-serif text-black text-3xl font-bold leading-tight">New companies as their accounts come in.</h2>
          <p className="mt-3 mb-6 font-sans text-base text-gray-700">One teardown at a time, by email. Unsubscribe any time.</p>
          <SubscribeForm />
        </div>
      </section>
    </div>
  )
}
