import { SITE_URL, seoPages } from './seoPages.js'

export function seoFor(pathname, origin = SITE_URL) {
  const path = pathname
  const page = seoPages[path] || { title: 'Page not found | PixelFit Studio', description: 'This PixelFit Studio page could not be found.', noindex: true }
  const base = String(origin).replace(/\/$/, '')
  const url = `${base}${path === '/' ? '/' : path}`
  const slug = path === '/' ? 'home' : path.slice(1)
  const image = `${base}/social/${slug}.png`
  const jsonLd = [{
    '@context': 'https://schema.org', '@type': 'WebPage', name: page.title,
    description: page.description, url, inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: 'PixelFit Studio', url: `${base}/` },
  }]
  if (path !== '/' && !page.noindex) {
    jsonLd.push({
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
        { '@type': 'ListItem', position: 2, name: page.title.split(' | ')[0], item: url },
      ],
    })
  }
  if (page.faq) {
    jsonLd.push({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: page.faq.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })),
    })
  }
  return { ...page, path, url, image, jsonLd }
}
