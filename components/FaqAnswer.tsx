import Link from 'next/link'
import { Fragment } from 'react'

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g

// FAQ answers are plain text in frontmatter but may carry a markdown link
// such as [FY2026 teardown](/oyo-fy2026). Render those as real links.
export default function FaqAnswer({ text }: { text: string }) {
  const parts: React.ReactNode[] = []
  let last = 0
  for (const m of Array.from(text.matchAll(LINK))) {
    if (m.index! > last) parts.push(text.slice(last, m.index))
    const [, label, href] = m
    parts.push(
      href.startsWith('/') ? (
        <Link key={m.index} href={href} className="font-semibold text-black underline underline-offset-4 hover:text-brand-red">{label}</Link>
      ) : (
        <a key={m.index} href={href} className="font-semibold text-black underline underline-offset-4 hover:text-brand-red">{label}</a>
      ),
    )
    last = m.index! + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>
}

// The same answer as plain text, for structured data.
export function faqPlain(text: string): string {
  return text.replace(LINK, '$1')
}
