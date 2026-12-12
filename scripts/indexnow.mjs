#!/usr/bin/env node
// Tell Bing (and Yandex, Seznam, Naver) via IndexNow which URLs are new or
// changed, so pages reach Bing's index, which ChatGPT search draws on, within
// hours instead of days. Run after a production deploy:
//   node scripts/indexnow.mjs /oyo-fy2026 /oyo-fy2025      (named paths)
//   node scripts/indexnow.mjs --since "12 December 2026"   (everything updated since)
// The key is public by design: it is served at /<key>.txt to prove ownership.

const HOST = 'unpopularvoice.com'
const KEY = 'd0877869b0f278a1c2a5efd285359235'
const args = process.argv.slice(2)

async function sitemapSince(since) {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text()
  const cutoff = new Date(since + ' 00:00 GMT+0530').getTime()
  const out = []
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)) {
    if (new Date(m[2]).getTime() >= cutoff) out.push(m[1])
  }
  return out
}

let urls
if (args[0] === '--since') urls = await sitemapSince(args[1])
else urls = args.map((p) => (p.startsWith('http') ? p : `https://${HOST}${p.startsWith('/') ? '' : '/'}${p}`))
urls = [...new Set([...urls, `https://${HOST}/sitemap.xml`, `https://${HOST}/llms.txt`])]
if (urls.length === 2 && !args.length) { console.error('usage: indexnow.mjs <paths...> | --since "<date>"'); process.exit(1) }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
})
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urls.length} URLs`)
for (const u of urls) console.log('  ' + u)
if (res.status >= 300) process.exit(1)
