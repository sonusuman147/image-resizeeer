import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { seoPages, SITE_URL } from '../src/utils/seoPages.js'
import { seoFor } from '../src/utils/seoMetadata.js'

const origin = SITE_URL
const dist = resolve('dist')
const template = await readFile(resolve(dist, 'index.html'), 'utf8')
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const staticBody = (path, page) => {
  const heading = page.title.split(' | ')[0]
  if (path === '/') return `<main><article><h1>PixelFit Studio</h1><p>${escape(page.description)}</p><nav aria-label="Image tools"><ul>${Object.entries(seoPages).filter(([route, item]) => route !== '/' && !item.noindex).map(([route, item]) => `<li><a href="${escape(route)}">${escape(item.title.split(' | ')[0])}</a></li>`).join('')}</ul></nav></article></main>`
  const guide = page.steps ? `<section><h2>How to use ${escape(heading)}</h2><ol>${page.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol></section>` : ''
  const sections = page.sections?.map(section => `<section><h2>${escape(section.heading)}</h2>${section.paragraphs.map(text => `<p>${escape(text)}</p>`).join('')}</section>`).join('') || ''
  const faq = page.faq ? `<section><h2>Frequently asked questions</h2>${page.faq.map(([question, answer]) => `<h3>${escape(question)}</h3><p>${escape(answer)}</p>`).join('')}</section>` : ''
  const support = path === '/contact' || path === '/about' || path === '/help' ? '<p><a href="https://github.com/sonusuman147/image-resizeeer">GitHub repository</a> · <a href="https://github.com/sonusuman147/image-resizeeer/issues">Issues and feedback</a></p>' : ''
  const help = path === '/help' ? `<section><h2>Tool guides</h2><ul>${Object.entries(seoPages).filter(([, item]) => item.steps).map(([route, item]) => `<li><a href="${escape(route)}">${escape(item.title.split(' | ')[0])}</a></li>`).join('')}</ul></section>` : ''
  return `<main><article><nav aria-label="Breadcrumb"><a href="/">Home</a> / ${escape(heading)}</nav><h1>${escape(heading)}</h1><p>${escape(page.intro)}</p>${guide}${sections}${faq}${help}${support}</article></main>`
}
const metadata = page => `
    <meta name="robots" content="${page.noindex ? 'noindex, nofollow' : 'index, follow'}" />
    <link rel="canonical" href="${escape(page.url)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="PixelFit Studio" />
    <meta property="og:title" content="${escape(page.title)}" />
    <meta property="og:description" content="${escape(page.description)}" />
    <meta property="og:url" content="${escape(page.url)}" />
    <meta property="og:image" content="${escape(page.image)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escape(page.title)}" />
    <meta name="twitter:description" content="${escape(page.description)}" />
    <meta name="twitter:image" content="${escape(page.image)}" />
    <script type="application/ld+json" data-seo-schema>${JSON.stringify(page.jsonLd).replace(/</g, '\\u003c')}</script>`
function render(path) {
  const page = seoFor(path, origin)
  let html = template.replace(/<title>[^<]*<\/title>/, `<title>${escape(page.title)}</title>`)
  html = html.replace(/<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/, `<meta name="description" content="${escape(page.description)}" />`)
  html = html.replace(/<!-- SEO_START -->[\s\S]*?<!-- SEO_END -->/, `<!-- SEO_START -->${metadata(page)}\n    <!-- SEO_END -->`)
  html = html.replace('<div id="root"></div>', `<div id="root">${path === '/history' ? '' : staticBody(path, page)}</div>`)
  return html
}
await mkdir(resolve(dist, 'seo'), { recursive: true })
for (const path of Object.keys(seoPages).filter(path => path !== '/')) {
  await writeFile(resolve(dist, 'seo', `${path.slice(1)}.html`), render(path))
}
const indexed = Object.keys(seoPages).filter(path => !seoPages[path].noindex)
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed.map(path => `  <url><loc>${escape(seoFor(path, origin).url)}</loc></url>`).join('\n')}\n</urlset>\n`
await writeFile(resolve(dist, 'sitemap.xml'), sitemap)
await writeFile(resolve(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /history\nDisallow: /seo/\nSitemap: ${origin}/sitemap.xml\n`)
console.log(`Generated SEO HTML for ${Object.keys(seoPages).length} routes at ${origin}`)
