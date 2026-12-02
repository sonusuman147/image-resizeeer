import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { seoFor } from '../utils/seoMetadata'

function setMeta(key, value, attribute = 'name') {
  let node = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!node) { node = document.createElement('meta'); node.setAttribute(attribute, key); document.head.appendChild(node) }
  node.setAttribute('content', value)
}
function setLink(rel, href) {
  let node = document.head.querySelector(`link[rel="${rel}"]`)
  if (!node) { node = document.createElement('link'); node.rel = rel; document.head.appendChild(node) }
  node.href = href
}

export default function SeoHead() {
  const { pathname } = useLocation()
  useEffect(() => {
    const page = seoFor(pathname)
    document.title = page.title
    setMeta('description', page.description)
    setMeta('robots', page.noindex ? 'noindex, nofollow' : 'index, follow')
    setLink('canonical', page.url)
    setMeta('og:type', 'website', 'property')
    setMeta('og:site_name', 'PixelFit Studio', 'property')
    setMeta('og:title', page.title, 'property')
    setMeta('og:description', page.description, 'property')
    setMeta('og:url', page.url, 'property')
    setMeta('og:image', page.image, 'property')
    setMeta('og:image:width', '1200', 'property')
    setMeta('og:image:height', '630', 'property')
    setMeta('twitter:card', 'summary_large_image')
    setMeta('twitter:title', page.title)
    setMeta('twitter:description', page.description)
    setMeta('twitter:image', page.image)
    let schema = document.head.querySelector('script[data-seo-schema]')
    if (!schema) { schema = document.createElement('script'); schema.type = 'application/ld+json'; schema.dataset.seoSchema = ''; document.head.appendChild(schema) }
    schema.textContent = JSON.stringify(page.jsonLd).replace(/</g, '\\u003c')
  }, [pathname])
  return null
}
