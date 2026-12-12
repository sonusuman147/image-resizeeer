import { encodeCanvas } from './passportPhoto.js'
import { validDimensions } from './resizeImage.js'

const decoder = new TextDecoder('latin1')
export const CLEAN_FORMATS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

function ascii(bytes, start, length) { return decoder.decode(bytes.subarray(start, start + length)) }
function u32be(bytes, start) { return (bytes[start] * 0x1000000 + (bytes[start + 1] << 16) + (bytes[start + 2] << 8) + bytes[start + 3]) >>> 0 }
function u32le(bytes, start) { return (bytes[start] + (bytes[start + 1] << 8) + (bytes[start + 2] << 16) + bytes[start + 3] * 0x1000000) >>> 0 }

export function scanMetadata(bytes) {
  const found = { exif: false, xmp: false, iptc: false, comments: false, text: false, other: false, icc: false, dpi: null }
  if (bytes.length >= 8 && ascii(bytes, 1, 3) === 'PNG') {
    let offset = 8
    while (offset + 12 <= bytes.length) {
      const size = u32be(bytes, offset), type = ascii(bytes, offset + 4, 4), data = offset + 8
      if (size > bytes.length - data - 4) break
      if (type === 'eXIf') found.exif = true
      if (type === 'iTXt' || type === 'tEXt' || type === 'zTXt') { found.text = true; if (ascii(bytes, data, Math.min(size, 100)).toLowerCase().includes('xml')) found.xmp = true }
      if (type === 'iCCP') found.icc = true
      if (type === 'tIME') found.comments = true
      if (type[0] === type[0]?.toLowerCase() && !['eXIf', 'iTXt', 'tEXt', 'zTXt', 'iCCP', 'tIME', 'pHYs', 'gAMA', 'cHRM', 'sRGB', 'bKGD'].includes(type)) found.other = true
      if (type === 'pHYs' && size >= 9 && bytes[data + 8] === 1) found.dpi = Math.round(u32be(bytes, data) * 0.0254)
      offset = data + size + 4
      if (type === 'IEND') break
    }
    return { format: 'PNG', mime: 'image/png', found }
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2
    while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
      const marker = bytes[offset + 1]
      if (marker === 0xda || marker === 0xd9) break
      if (marker === 0xff) { offset++; continue }
      const length = bytes[offset + 2] * 256 + bytes[offset + 3]
      if (length < 2 || offset + 2 + length > bytes.length) break
      const header = ascii(bytes, offset + 4, Math.min(length - 2, 48))
      if (marker === 0xe1) { if (header.startsWith('Exif')) found.exif = true; else found.xmp = true }
      if (marker === 0xed) found.iptc = true
      if (marker === 0xe2 && header.startsWith('ICC_PROFILE')) found.icc = true
      if (marker >= 0xe2 && marker <= 0xef && marker !== 0xed && !(marker === 0xe2 && header.startsWith('ICC_PROFILE')) && marker !== 0xee) found.other = true
      if (marker === 0xfe) found.comments = true
      if (marker === 0xe0 && header.startsWith('JFIF') && length >= 14) {
        const unit = bytes[offset + 11], density = bytes[offset + 12] * 256 + bytes[offset + 13]
        if (unit === 1) found.dpi = density
        if (unit === 2) found.dpi = Math.round(density * 2.54)
      }
      offset += 2 + length
    }
    return { format: 'JPG', mime: 'image/jpeg', found }
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    let offset = 12
    while (offset + 8 <= bytes.length) {
      const type = ascii(bytes, offset, 4), size = u32le(bytes, offset + 4)
      if (size > bytes.length - offset - 8) break
      if (type === 'EXIF') found.exif = true
      if (type === 'XMP ') found.xmp = true
      if (type === 'ICCP') found.icc = true
      if (!['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'EXIF', 'XMP ', 'ICCP'].includes(type)) found.other = true
      offset += 8 + size + (size & 1)
    }
    return { format: 'WebP', mime: 'image/webp', found }
  }
  return { format: 'Unsupported or unrecognized', mime: null, found }
}

export function hasSensitiveMetadata(found) { return found.exif || found.xmp || found.iptc || found.comments || found.text || found.other }

export async function inspectImage(file, image) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const scan = scanMetadata(bytes)
  if (!scan.mime) throw new Error('Metadata inspection supports PNG, JPG, and WebP files. Convert this format first.')
  if (file.type && file.type !== scan.mime) throw new Error('File extension or MIME type does not match the image data.')
  const exifr = await import('exifr')
  let tags = {}, gps = null, parseError = null
  try {
    tags = await exifr.parse(file, { tiff: true, exif: true, gps: true, xmp: true, iptc: true, jfif: true, ihdr: true }) || {}
    gps = await exifr.gps(file).catch(() => null)
  } catch (cause) { parseError = `Some tags could not be decoded: ${cause.message}` }
  const resolutionUnit = tags.ResolutionUnit
  const xResolution = Number(tags.XResolution)
  const dpi = Number.isFinite(xResolution) && xResolution > 0 ? Math.round(xResolution * (resolutionUnit === 'cm' || resolutionUnit === 3 ? 2.54 : 1)) : scan.found.dpi
  return { scan, tags, gps, dpi, parseError, width: image.naturalWidth, height: image.naturalHeight, bytes: file.size }
}

export async function cleanImage(image, mime, quality = 0.92) {
  if (!(mime in CLEAN_FORMATS)) throw new Error('Choose PNG, JPG, or WebP output.')
  if (!validDimensions(image.naturalWidth, image.naturalHeight)) throw new Error('The image dimensions are unsupported.')
  if (image.naturalWidth * image.naturalHeight > 40_000_000) throw new Error('This image is too large for safe browser re-encoding.')
  const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas is unavailable.')
  if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height) }
  ctx.drawImage(image, 0, 0)
  const blob = await encodeCanvas(canvas, mime, quality)
  canvas.width = 0
  canvas.height = 0
  const scan = scanMetadata(new Uint8Array(await blob.arrayBuffer()))
  if (scan.mime !== mime || hasSensitiveMetadata(scan.found)) throw new Error('The browser output still contains metadata or has the wrong format. Download was blocked.')
  return { blob, scan }
}

export function displayTag(value) {
  if (value === null || value === undefined || value === '') return 'Not present'
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid timestamp' : value.toLocaleString()
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 300)
  return String(value).slice(0, 300)
}
