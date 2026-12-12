import Link from 'next/link'

interface IndexCard {
  href: string
  question: string
  product: string
  description: string
  cta: string
}

const CARDS: IndexCard[] = [
  {
    href: '/screener',
    question: 'Which startups are growing, and at what margin?',
    product: 'Screener',
    description:
      'Every company we cover in one sortable list: revenue, growth, profit, margin and net worth. Filter by sector and download the data.',
    cta: 'Open the screener',
  },
  {
    href: '/profitability-index',
    question: "Who's actually making money?",
    product: 'Profitability Index',
    description:
      'Every covered startup ranked by audited profit, cash from operations and margin. The list updates with every new teardown.',
    cta: 'See the rankings',
  },
  {
    href: '/employer-check',
    question: 'Is this startup safe to join?',
    product: 'Employer Check',
    description:
      'Profit, cash, debt and how long the money lasts, for every company we cover. Search one before you sign the offer.',
    cta: 'Check a company',
  },
]

export default function IndexesPanel() {
  return (
    <section className="bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16">
        <div className="mb-10 max-w-3xl">
          <p className="font-sans text-brand-red text-xs tracking-[0.25em] uppercase font-bold mb-2">
            Indexes
          </p>
          <h2 className="font-serif text-black text-3xl sm:text-4xl font-bold leading-tight">
            Three questions. Same audited data.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {CARDS.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="block bg-white border border-gray-200 hover:border-black rounded-xl p-6 transition-all group"
            >
              <p className="font-serif text-2xl text-black font-bold leading-snug mb-2 group-hover:text-brand-red transition-colors">
                {c.question}
              </p>
              <p className="font-sans text-[11px] tracking-[0.2em] uppercase font-semibold text-gray-500 mb-4">
                {c.product}
              </p>
              <p className="font-sans text-gray-600 text-[14px] leading-relaxed">
                {c.description}
              </p>
              <p className="font-sans text-brand-red text-sm font-semibold mt-5 group-hover:underline">
                {c.cta} <span aria-hidden="true">→</span>
              </p>
            </Link>
          ))}
        </div>

        {/* A quiet pointer to the MCP server (/ai) for readers who use AI assistants. */}
        <Link
          href="/ai"
          className="group mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-6 border border-gray-200 hover:border-black rounded-xl px-6 py-4 min-h-[44px] transition-colors"
        >
          <p className="font-sans text-gray-700 text-[15px] leading-relaxed">
            <span className="font-semibold text-black">Ask your AI.</span> Use ChatGPT or Claude to ask about any company here, answered from the same audited accounts.
          </p>
          <span className="shrink-0 font-sans text-brand-red text-sm font-semibold group-hover:underline">
            Set it up in a minute <span aria-hidden="true">→</span>
          </span>
        </Link>
      </div>
    </section>
  )
}
