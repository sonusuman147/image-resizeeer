export const MAX_IMAGE_PIXELS = 40_000_000

export function safeFilename(value, fallback = 'download') {
  const clean = String(value || '')
    .normalize('NFKC')
    .replace(/^[./\\]+/, '')
    .replace(/[\\/:*?"<>|\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '-')
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .trim()
  if (!clean) return fallback
  if (clean.length <= 180) return clean
  const dot = clean.lastIndexOf('.')
  const extension = dot > 0 && clean.length - dot <= 10 ? clean.slice(dot) : ''
  return clean.slice(0, 180 - extension.length).replace(/[. ]+$/, '') + extension
}

export async function safeImageSource(file) {
  if (!file || typeof file.size !== 'number') throw new Error('Choose an image file.')
  if (file.size > 25 * 1024 * 1024) throw new Error('This image is over 25 MB. Choose a smaller file.')
  if (file.type === 'image/png') {
    const header = new Uint8Array(await file.slice(0, 24).arrayBuffer())
    if (header.length >= 24 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => header[index] === byte)) {
      const view = new DataView(header.buffer)
      const width = view.getUint32(16), height = view.getUint32(20)
      if (!width || !height || width > 16384 || height > 16384 || width * height > MAX_IMAGE_PIXELS) throw new Error('This image is too large to process safely in the browser.')
    }
  }
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/svg+xml'].includes(file.type)) throw new Error('Unsupported image format.')
  if (file.type !== 'image/svg+xml') return file
  if (file.size > 2 * 1024 * 1024) throw new Error('SVG files must be 2 MB or smaller.')
  const text = await file.text()
  const parsed = new DOMParser().parseFromString(text, 'image/svg+xml')
  if (parsed.querySelector('parsererror') || parsed.documentElement.localName !== 'svg') throw new Error('This SVG is malformed.')
  const width = Number(parsed.documentElement.getAttribute('width'))
  const height = Number(parsed.documentElement.getAttribute('height'))
  if (width > 16384 || height > 16384 || width * height > MAX_IMAGE_PIXELS) throw new Error('This SVG is too large to process safely in the browser.')
  if (parsed.getElementsByTagName('*').length > 10000) throw new Error('This SVG is too complex to process safely.')
  const { default: createDOMPurify } = await import('dompurify')
  const purify = createDOMPurify(window)
  const sanitized = purify.sanitize(text, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'style', 'image', 'use', 'a', 'animate', 'animateMotion', 'animateTransform', 'set'],
    FORBID_ATTR: ['style', 'href', 'xlink:href'],
  })
  const clean = new DOMParser().parseFromString(sanitized, 'image/svg+xml')
  if (clean.querySelector('parsererror') || clean.documentElement.localName !== 'svg') throw new Error('This SVG could not be sanitized.')
  for (const element of clean.getElementsByTagName('*')) {
    for (const attribute of [...element.attributes]) {
      if (/^on/i.test(attribute.name) || /url\s*\(/i.test(attribute.value) && !/^url\(#[\w.-]+\)$/i.test(attribute.value.trim())) element.removeAttribute(attribute.name)
    }
  }
  return new Blob([new XMLSerializer().serializeToString(clean)], { type: 'image/svg+xml' })
}
