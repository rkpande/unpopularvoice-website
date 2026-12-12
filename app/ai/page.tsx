import type { Metadata } from 'next'
import Link from 'next/link'
import { TOOL_CALLS_PER_MINUTE } from '@/lib/mcp-guard'
import { getIndexedCompanies, onePerCompany } from '@/lib/financials'
import { getAllArticles } from '@/lib/articles'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://unpopularvoice.com'
const MCP_URL = `${SITE_URL}/mcp`

export const metadata: Metadata = {
  title: 'Use UnpopularVoice with AI',
  description:
    'Connect Claude, ChatGPT, Cursor or VS Code to UnpopularVoice and ask about the audited revenue, profit and net worth of Indian startups. Free, read-only, no login.',
  alternates: { canonical: `${SITE_URL}/ai` },
}

const TOOLS: [string, string][] = [
  ['search_companies', 'Find a company by brand, legal name, CIN or sector.'],
  ['get_company_financials', 'Audited revenue, profit and net worth for every year we hold, with the source document, key findings, FAQ and corrections.'],
  ['compare_companies', 'Two to four companies side by side, with growth and margin.'],
  ['rank_companies', 'Top 10 by profit, loss, margin, growth or revenue, optionally in one sector.'],
  ['list_sectors', 'The sectors we cover and how many companies each has.'],
  ['get_article_summary', 'Summary, key findings and FAQ of one article, with its link.'],
]

const EXAMPLES = [
  'Is OYO actually profitable before tax credits?',
  'Compare Dhan and Zerodha on revenue, profit and margin.',
  'Which fintechs had the highest net margin in their latest audited year?',
  'What does Zepto’s IPO prospectus say about its losses?',
  'Which startups covered by UnpopularVoice are still losing money in D2C?',
]

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24">
      <h2 id={`${id}-h`} className="font-serif text-black text-2xl sm:text-3xl font-bold mb-4">
        {title}
      </h2>
      <div className="font-sans text-gray-800 text-[1.0625rem] leading-relaxed space-y-4 max-w-[65ch]">{children}</div>
    </section>
  )
}

function Code({ children }: { children: string }) {
  return (
    <div className="overflow-x-auto rounded-lg bg-gray-950" tabIndex={0} role="group" aria-label="Code">
      <pre className="p-4 font-mono text-sm text-gray-100 leading-relaxed whitespace-pre">{children}</pre>
    </div>
  )
}

export default function AiPage() {
  const companies = getIndexedCompanies(onePerCompany(getAllArticles())).length

  return (
    <div className="min-h-[calc(100vh-72px)]">
      <div className="bg-black">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 pt-16 pb-14">
          <div className="w-10 h-1 bg-brand-red mb-6" />
          <h1 className="font-serif text-white text-4xl sm:text-5xl font-bold leading-tight mb-5">
            Ask your AI about Indian startups&apos; audited numbers
          </h1>
          <p className="font-sans text-white/70 text-lg leading-relaxed max-w-2xl">
            Connect Claude, ChatGPT, Cursor or VS Code to UnpopularVoice and ask about the revenue,
            profit and net worth of {companies} Indian companies, straight from their audited accounts
            and IPO prospectuses. Free, read-only, no login.
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-14 space-y-14">
        <Section id="url" title="The server address">
          <p>
            UnpopularVoice runs a Model Context Protocol (MCP) server, the standard way for AI
            assistants to use outside tools. Add this address wherever your assistant asks for an
            MCP server or custom connector:
          </p>
          <Code>{MCP_URL}</Code>
        </Section>

        <Section id="connect" title="How to connect">
          <p>
            <strong className="text-black">Claude</strong> (claude.ai or the desktop app): add a custom
            connector and paste the address above.
          </p>
          <p>
            <strong className="text-black">Claude Code:</strong>
          </p>
          <Code>{`claude mcp add --transport http unpopularvoice ${MCP_URL}`}</Code>
          <p>
            <strong className="text-black">ChatGPT:</strong> where your plan allows custom connectors,
            create one and paste the address above.
          </p>
          <p>
            <strong className="text-black">Cursor:</strong> add this to <code className="font-mono text-sm">.cursor/mcp.json</code>:
          </p>
          <Code>{`{
  "mcpServers": {
    "unpopularvoice": { "url": "${MCP_URL}" }
  }
}`}</Code>
          <p>
            <strong className="text-black">VS Code:</strong> add this to <code className="font-mono text-sm">.vscode/mcp.json</code>:
          </p>
          <Code>{`{
  "servers": {
    "unpopularvoice": { "type": "http", "url": "${MCP_URL}" }
  }
}`}</Code>
        </Section>

        <Section id="tools" title="What it can do">
          <ul className="space-y-3">
            {TOOLS.map(([name, what]) => (
              <li key={name}>
                <code className="font-mono text-sm text-black bg-gray-100 rounded px-1.5 py-0.5">{name}</code>
                <span className="block mt-1">{what}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="examples" title="Things to ask">
          <ul className="list-disc pl-5 space-y-2">
            {EXAMPLES.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </Section>

        <Section id="terms" title="Fair use">
          <p>
            The server is free and needs no account. It returns figures, summaries and links, not
            full articles; read the analysis on the site. It allows {TOOL_CALLS_PER_MINUTE} tool calls
            a minute from each address.
          </p>
          <p>
            Every answer carries its source and a link back to the article. If you publish anything
            built on these figures, please cite UnpopularVoice and link the article. Figures are in
            rupees crore, financial years end on 31 March, and nothing here is investment advice.
          </p>
          <p>
            The figures are the same ones on the site, corrections included. See our{' '}
            <Link href="/editorial-standards" className="font-semibold text-black underline underline-offset-4 hover:text-brand-red">
              editorial standards
            </Link>{' '}
            and{' '}
            <Link href="/corrections" className="font-semibold text-black underline underline-offset-4 hover:text-brand-red">
              corrections
            </Link>
            .
          </p>
        </Section>
      </div>
    </div>
  )
}
