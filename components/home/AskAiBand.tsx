import Link from 'next/link'
import CopyAddress from './CopyAddress'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://unpopularvoice.com'

const EXAMPLES = [
  'Is OYO actually profitable before tax credits?',
  'Compare Dhan and Zerodha on revenue, profit and margin.',
  'Which fintechs had the highest net margin last year?',
]

// The home page's entry to the MCP server: what it is, how to connect in
// three steps, and what to ask. Full instructions live on /ai.
export default function AskAiBand({ companyCount }: { companyCount: number }) {
  return (
    <section aria-labelledby="ask-ai-h" className="bg-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20 grid lg:grid-cols-[1fr_1.1fr] gap-10 lg:gap-16">
        <div className="min-w-0">
          <p className="font-sans text-brand-red text-xs tracking-[0.25em] uppercase font-bold mb-3">
            New: Ask your AI
          </p>
          <h2 id="ask-ai-h" className="font-serif text-white text-3xl sm:text-4xl font-bold leading-tight text-balance">
            Ask Claude or ChatGPT. Get the audited answer.
          </h2>
          <p className="mt-5 font-sans text-white/75 text-base sm:text-lg leading-relaxed max-w-xl">
            Connect your AI assistant to UnpopularVoice and it answers questions about {companyCount} Indian
            startups from the same audited accounts behind every teardown, with the source and a link to the
            article. Free, read-only, no login.
          </p>
          <p className="mt-4 font-sans text-white/60 text-sm leading-relaxed max-w-xl">
            It works through MCP (Model Context Protocol), the open standard AI assistants use to connect to
            outside data. Claude, ChatGPT, Cursor and VS Code all support it.
          </p>
          <Link
            href="/ai"
            className="mt-7 inline-flex items-center min-h-[44px] font-sans font-semibold text-white text-sm border-b border-white/40 hover:border-brand-red hover:text-brand-red transition-colors"
          >
            Full setup guide for each assistant <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </div>

        <ol className="space-y-7 min-w-0">
          <li className="flex gap-4">
            <span aria-hidden="true" className="font-serif text-brand-red text-2xl font-bold leading-none pt-0.5 w-6 shrink-0">1</span>
            <div className="flex-1 min-w-0">
              <p className="font-sans text-white font-semibold mb-3">Copy the server address</p>
              <CopyAddress value={`${SITE_URL}/mcp`} />
            </div>
          </li>
          <li className="flex gap-4">
            <span aria-hidden="true" className="font-serif text-brand-red text-2xl font-bold leading-none pt-0.5 w-6 shrink-0">2</span>
            <div className="flex-1 min-w-0">
              <p className="font-sans text-white font-semibold mb-1">Add it to your assistant</p>
              <p className="font-sans text-white/70 text-[15px] leading-relaxed">
                In Claude, add a custom connector and paste the address. In ChatGPT, create a custom connector
                where your plan allows it. Cursor and VS Code take it in their MCP settings.
              </p>
            </div>
          </li>
          <li className="flex gap-4">
            <span aria-hidden="true" className="font-serif text-brand-red text-2xl font-bold leading-none pt-0.5 w-6 shrink-0">3</span>
            <div className="flex-1 min-w-0">
              <p className="font-sans text-white font-semibold mb-2">Ask</p>
              <ul className="space-y-2">
                {EXAMPLES.map((q) => (
                  <li key={q} className="font-serif text-white/90 text-lg leading-snug border-l-2 border-white/20 pl-3">
                    &ldquo;{q}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          </li>
        </ol>
      </div>
    </section>
  )
}
