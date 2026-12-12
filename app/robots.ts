import type { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://unpopularvoice.com'

// Policy (12 Dec 2026, owner's decision): every crawler is welcome, including AI
// search, retrieval and model-training bots. Being cited in AI answers and known
// to the models is how a niche publisher gets named. The AI bots are listed by
// name only to make that choice explicit; they get exactly the same access as `*`.
const AI_BOTS = [
  // Search and answer retrieval
  'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot',
  'Perplexity-User', 'Bingbot', 'DuckAssistBot',
  // Model training
  'GPTBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'Applebot-Extended', 'CCBot',
  'meta-externalagent', 'Amazonbot', 'cohere-ai', 'Bytespider',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/' },
      { userAgent: AI_BOTS, allow: '/' },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
