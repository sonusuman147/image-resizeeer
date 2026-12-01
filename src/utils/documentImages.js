import { validDimensions } from './resizeImage.js'
import { encodeCanvas } from './passportPhoto.js'

export const DOCUMENT_TOOLS = [
  { id: 'signature', label: 'Signature Resizer', description: 'Crop, clean, and resize a signature.' },
  { id: 'exam', label: 'Exam Photo Resizer', description: 'Fit an application photo to exact dimensions.' },
  { id: 'compress', label: 'Document Image Compressor', description: 'Reduce a scanned image to a file size target.' },
  { id: 'join', label: 'Photo and Signature Joiner', description: 'Combine a photo and signature into one image.' },
  { id: 'custom', label: 'Custom KB Resizer', description: 'Set dimensions and a target file size together.' },
]

export function dimensionsFor(values, image) {
  const dpi = Number(values.dpi)
  if (!Number.isFinite(dpi) || dpi < 72 || dpi > 600) throw new Error('DPI must be between 72 and 600.')
  if (values.width === '' && values.height === '') return { width: image.naturalWidth, height: image.naturalHeight }
  if (values.width === '' || values.height === '') throw new Error('Enter both width and height, or leave both blank.')
  const multiplier = { px: 1, mm: dpi / 25.4, cm: dpi / 2.54, in: dpi }[values.unit]
  if (!multiplier) throw new Error('Choose a supported unit.')
  const width = Math.round(Number(values.width) * multiplier), height = Math.round(Number(values.height) * multiplier)
  if (!validDimensions(width, height)) throw new Error('Enter valid dimensions within the browser canvas limit.')
  return { width, height }
}

export function renderDocument(image, values, dimensions, previewMax = null) {
  if (!image || !validDimensions(dimensions.width, dimensions.height)) throw new Error('Upload a valid image.')
  const factor = previewMax ? Math.min(1, previewMax / Math.max(dimensions.width, dimensions.height)) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(dimensions.width * factor)); canvas.height = Math.max(1, Math.round(dimensions.height * factor))
  const ctx = canvas.getContext('2d', { willReadFrequently: values.cleanup || values.grayscale })
  if (!ctx) throw new Error('Canvas is unavailable.')
  ctx.fillStyle = values.background; ctx.fillRect(0, 0, canvas.width, canvas.height)
  const mode = values.crop === 'crop' ? Math.max : Math.min
  const scale = mode(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight)
  const drawW = image.naturalWidth * scale, drawH = image.naturalHeight * scale
  const x = Number(values.positionX) / 100, y = Number(values.positionY) / 100
  if (![x, y].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) throw new Error('Choose a valid crop position.')
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, (canvas.width - drawW) * x, (canvas.height - drawH) * y, drawW, drawH)
  if (values.grayscale || values.cleanup) {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = pixels.data, threshold = Number(values.threshold)
    if (values.cleanup && (!Number.isFinite(threshold) || threshold < 0 || threshold > 255)) throw new Error('Choose a cleanup threshold from 0 to 255.')
    for (let i = 0; i < data.length; i += 4) {
      const luminance = Math.round(data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722)
      if (values.cleanup && luminance >= threshold) { data[i] = 255; data[i + 1] = 255; data[i + 2] = 255 }
      else if (values.grayscale) data[i] = data[i + 1] = data[i + 2] = luminance
    }
    ctx.putImageData(pixels, 0, 0)
  }
  return canvas
}

export function joinDocuments(photoCanvas, signatureCanvas, direction, gap, background) {
  if (!['horizontal', 'vertical'].includes(direction)) throw new Error('Choose a join direction.')
  const spacing = Number(gap)
  if (!Number.isSafeInteger(spacing) || spacing < 0 || spacing > 1000) throw new Error('Gap must be 0–1000 pixels.')
  const width = direction === 'horizontal' ? photoCanvas.width + signatureCanvas.width + spacing : Math.max(photoCanvas.width, signatureCanvas.width)
  const height = direction === 'vertical' ? photoCanvas.height + signatureCanvas.height + spacing : Math.max(photoCanvas.height, signatureCanvas.height)
  if (!validDimensions(width, height)) throw new Error('Joined dimensions exceed the browser canvas limit.')
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas is unavailable.')
  ctx.fillStyle = background; ctx.fillRect(0, 0, width, height)
  if (direction === 'horizontal') {
    ctx.drawImage(photoCanvas, 0, (height - photoCanvas.height) / 2)
    ctx.drawImage(signatureCanvas, photoCanvas.width + spacing, (height - signatureCanvas.height) / 2)
  } else {
    ctx.drawImage(photoCanvas, (width - photoCanvas.width) / 2, 0)
    ctx.drawImage(signatureCanvas, (width - signatureCanvas.width) / 2, photoCanvas.height + spacing)
  }
  return canvas
}

export async function encodeDocument(canvas, mime, quality, targetKb) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) throw new Error('Choose JPG, PNG, or WebP.')
  const cap = Number(quality) / 100
  if (!Number.isFinite(cap) || cap < 0.1 || cap > 1) throw new Error('Quality must be 10–100%.')
  if (targetKb === '') return { blob: await encodeCanvas(canvas, mime, cap), achieved: true }
  const bytes = Number(targetKb) * 1024
  if (!Number.isFinite(bytes) || bytes < 1024 || bytes > 20 * 1024 * 1024) throw new Error('Target size must be 1–20,480 KB.')
  if (mime === 'image/png') {
    const blob = await encodeCanvas(canvas, mime)
    return { blob, achieved: blob.size <= bytes }
  }
  let best = await encodeCanvas(canvas, mime, 0.1)
  if (best.size > bytes) return { blob: best, achieved: false }
  let low = 0.1, high = cap
  for (let i = 0; i < 10; i++) {
    const mid = (low + high) / 2
    const candidate = await encodeCanvas(canvas, mime, mid)
    if (candidate.size <= bytes) { best = candidate; low = mid } else high = mid
  }
  return { blob: best, achieved: true }
}

export function validateOutput({ width, height, size, mime }, requirements) {
  const checks = []
  const compare = (label, input, actual, unit, op) => {
    if (input === '') return
    const expected = Number(input)
    if (!Number.isFinite(expected) || expected <= 0) { checks.push({ label, ok: false, message: 'Enter a positive requirement.' }); return }
    const ok = op(actual, expected)
    checks.push({ label, ok, message: `${actual}${unit} ${ok ? 'meets' : 'does not meet'} ${expected}${unit}` })
  }
  compare('Width', requirements.width, width, ' px', (a, b) => a === b)
  compare('Height', requirements.height, height, ' px', (a, b) => a === b)
  compare('Maximum size', requirements.maxKb, Math.round(size / 1024 * 10) / 10, ' KB', (a, b) => a <= b)
  compare('Minimum size', requirements.minKb, Math.round(size / 1024 * 10) / 10, ' KB', (a, b) => a >= b)
  if (requirements.format) checks.push({ label: 'Format', ok: mime === requirements.format, message: `${mime === requirements.format ? 'Matches' : 'Does not match'} ${requirements.format}` })
  return checks
}
