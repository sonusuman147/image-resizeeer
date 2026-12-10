import { validDimensions } from './resizeImage.js'

export const CONVERT_FORMATS = [
  { label: 'PNG', mime: 'image/png', extension: 'png', transparency: true },
  { label: 'JPG', mime: 'image/jpeg', extension: 'jpg', transparency: false },
  { label: 'JPEG', mime: 'image/jpeg', extension: 'jpeg', transparency: false },
  { label: 'WebP', mime: 'image/webp', extension: 'webp', transparency: true },
  { label: 'AVIF', mime: 'image/avif', extension: 'avif', transparency: true, optional: true },
]

export const unavailableFormats = [
  { name: 'BMP', reason: 'This browser has no verified BMP canvas encoder.' },
  { name: 'ICO', reason: 'This browser has no verified ICO canvas encoder.' },
  { name: 'HEIC', reason: 'This browser has no verified HEIC canvas encoder.' },
  { name: 'TIFF', reason: 'This browser has no verified TIFF canvas encoder.' },
]

const ascii = (bytes, start, end) => String.fromCharCode(...bytes.slice(start, end))

export function detectImageFormat(bytes) {
  if (bytes.length >= 8 && bytes.slice(0, 8).every((value, index) => value === [137, 80, 78, 71, 13, 10, 26, 10][index])) return 'PNG'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'JPG'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'WebP'
  if (ascii(bytes, 0, 3) === 'GIF') return 'GIF'
  if (ascii(bytes, 0, 2) === 'BM') return 'BMP'
  if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) return 'ICO'
  if (ascii(bytes, 0, 4) === 'II*\0' || ascii(bytes, 0, 4) === 'MM\0*') return 'TIFF'
  if (ascii(bytes, 4, 8) === 'ftyp') {
    const brands = ascii(bytes, 8, Math.min(bytes.length, 32))
    if (/avif|avis/.test(brands)) return 'AVIF'
    if (/heic|heix|hevc|hevx|mif1|msf1/.test(brands)) return 'HEIC'
  }
  return null
}

export async function identifyImage(file) {
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer())
  const detected = detectImageFormat(bytes)
  if (!detected) throw new Error('This file does not have a recognized image signature.')
  return detected
}

export function matchesOutputSignature(bytes, format) {
  const detected = detectImageFormat(bytes)
  return detected === (format.mime === 'image/jpeg' ? 'JPG' : format.label)
}

async function encode(canvas, format, quality) {
  const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Image encoding failed.')), format.mime, quality))
  const bytes = new Uint8Array(await blob.slice(0, 32).arrayBuffer())
  if (blob.type !== format.mime || !matchesOutputSignature(bytes, format)) throw new Error(`${format.label} export is unavailable in this browser. No download was created.`)
  return blob
}

export async function canEncode(format) {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    return Boolean(await encode(canvas, format, 0.8))
  } catch {
    return false
  }
}

export async function convertImage({ image, format, quality = 0.9, background = '#ffffff', width = image.naturalWidth, height = image.naturalHeight }) {
  if (!CONVERT_FORMATS.includes(format)) throw new Error('Choose a supported output format.')
  if (!validDimensions(image.naturalWidth, image.naturalHeight) || !validDimensions(width, height)) throw new Error('The image dimensions exceed browser limits.')
  if (!Number.isFinite(quality) || quality < 0.01 || quality > 1) throw new Error('Choose a valid quality setting.')
  if (!/^#[0-9a-fA-F]{6}$/.test(background)) throw new Error('Choose a valid background color.')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported in this browser.')
  if (!format.transparency) {
    context.fillStyle = background
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.drawImage(image, 0, 0, width, height)
  return encode(canvas, format, quality)
}
