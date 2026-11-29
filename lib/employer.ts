import type { ArticleMeta } from './articles'

export const VERDICT_LABEL: Record<'solid' | 'watch' | 'caution', string> = {
  solid: 'Solid',
  watch: 'Watch',
  caution: 'Caution',
}

const VERDICT_MEANING: Record<'solid' | 'watch' | 'caution', string> = {
  solid: 'strong signals in the accounts',
  watch: 'mixed signals worth asking about',
  caution: 'financial risk flags in the accounts',
}

// The question job seekers search ("is Zepto a good company to join"),
// answered from the article's own employer score. Shown on the article and in
// its FAQ structured data, so the markup always matches what readers see.
export function employerFaq(a: ArticleMeta): { q: string; a: string } | null {
  const es = a.employerScore
  // Only the company's main teardown (the one carrying `financials`) answers,
  // so follow-up pieces never give a second, older verdict for the same company.
  if (!es?.summary || !a.financials) return null
  const v = es.verdict
  return {
    q: `Is ${a.company} a safe company to work for?`,
    a: `${es.summary} On its latest audited accounts, UnpopularVoice rates ${a.company} "${VERDICT_LABEL[v]}" as an employer: ${VERDICT_MEANING[v]}. This reads only the audited finances, not culture, pay or management.`,
  }
}
