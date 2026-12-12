import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { seoPages, SITE_URL } from '../src/utils/seoPages.js'
import { seoFor } from '../src/utils/seoMetadata.js'

const read = path => readFile(resolve(path), 'utf8')
const vercel = JSON.parse(await read('vercel.json'))
const rewrites = new Map(vercel.rewrites.map(item => [item.source, item.destination]))
assert.equal(new Set(vercel.rewrites.map(item => item.source)).size, vercel.rewrites.length, 'duplicate route rewrites')
const sitemap = await read('dist/sitemap.xml')
const robots = await read('dist/robots.txt')
assert(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`))
assert(robots.includes('Disallow: /history'))
for (const [path, config] of Object.entries(seoPages)) {
  const page = seoFor(path)
  const html = await read(path === '/' ? 'dist/index.html' : `dist/seo/${path.slice(1)}.html`)
  assert(html.includes(`<title>${page.title}</title>`), `${path} title`)
  assert(html.includes(`rel="canonical" href="${page.url}"`), `${path} canonical`)
  assert(html.includes(`property="og:image" content="${page.image}"`), `${path} social image`)
  assert(html.includes(`property="og:title" content="${page.title}"`), `${path} social title`)
  assert(html.includes(`name="twitter:image" content="${page.image}"`), `${path} Twitter image`)
  assert(html.includes('type="application/ld+json"'), `${path} structured data`)
  assert(html.includes(`name="robots" content="${config.noindex ? 'noindex, nofollow' : 'index, follow'}"`), `${path} robots meta`)
  assert.equal(sitemap.includes(`<loc>${page.url}</loc>`), !config.noindex, `${path} sitemap entry`)
  assert(!page.jsonLd.some(item => item['@type'] === 'FAQPage'), `${path} unsupported FAQ rich-result claim`)
  if (path !== '/') {
    assert.equal(rewrites.get(path), `/seo/${path.slice(1)}.html`, `${path} Vercel rewrite`)
    if (config.faq) {
      assert(html.includes('<h2>Frequently asked questions</h2>'), `${path} static FAQ`)
      assert(html.includes('https://schema.org'), `${path} schema`)
    }
  }
  const image = await readFile(resolve(`dist/social/${path.slice(1) || 'home'}.png`))
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${path} PNG signature`)
  assert.equal(image.readUInt32BE(16), 1200, `${path} image width`)
  assert.equal(image.readUInt32BE(20), 630, `${path} image height`)
}
assert.equal(rewrites.size, Object.keys(seoPages).length - 1)
const headers = vercel.headers || []
const globalHeaders = new Map((headers.find(rule => rule.source === '/(.*)')?.headers || []).map(({ key, value }) => [key, value]))
for (const key of ['Cache-Control', 'Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy']) {
  assert(globalHeaders.has(key), `missing ${key} deployment header`)
}
const index = await read('dist/index.html')
const inlineTheme = index.match(/<script>([\s\S]*?)<\/script>/)?.[1]
assert(inlineTheme, 'missing inline theme setup')
const themeHash = createHash('sha256').update(inlineTheme).digest('base64')
assert(globalHeaders.get('Content-Security-Policy').includes(`'sha256-${themeHash}'`), 'theme setup blocked by CSP')
assert(globalHeaders.get('Content-Security-Policy').includes("'wasm-unsafe-eval'"), 'AI runtime needs WebAssembly')
assert(headers.some(rule => rule.source === '/assets/(.*)' && rule.headers.some(header => header.key === 'Cache-Control' && header.value.includes('immutable'))), 'hashed assets need immutable caching')
assert(!headers.some(rule => rule.source === '/(.*)' && rule.headers.some(header => header.key === 'Cache-Control' && header.value.includes('immutable'))), 'HTML must revalidate')
console.log(`SEO output verified for ${Object.keys(seoPages).length} routes.`)
