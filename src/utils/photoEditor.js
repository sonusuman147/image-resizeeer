import { validDimensions } from './resizeImage.js'
import { encodeCanvas } from './passportPhoto.js'

export const editorDefaults = { brightness: 0, contrast: 0, saturation: 0, exposure: 0, highlights: 0, shadows: 0, temperature: 0, sharpness: 0, blur: 0, grayscale: 0, sepia: 0 }
export const editorControls = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100, unit: '%' },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100, unit: '%' },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100, unit: '%' },
  { key: 'exposure', label: 'Exposure', min: -200, max: 200, unit: '' },
  { key: 'highlights', label: 'Highlights', min: -100, max: 100, unit: '%' },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100, unit: '%' },
  { key: 'temperature', label: 'Temperature', min: -100, max: 100, unit: '' },
  { key: 'sharpness', label: 'Sharpness', min: 0, max: 100, unit: '%' },
  { key: 'blur', label: 'Blur', min: 0, max: 20, unit: ' px' },
  { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, unit: '%' },
  { key: 'sepia', label: 'Sepia', min: 0, max: 100, unit: '%' },
]
export const editorPresets = {
  Original: editorDefaults,
  Vivid: { ...editorDefaults, contrast: 12, saturation: 32, sharpness: 20 },
  Portrait: { ...editorDefaults, brightness: 6, contrast: -7, temperature: 12, saturation: 5 },
  Cool: { ...editorDefaults, contrast: 8, temperature: -28, saturation: 8 },
  Warm: { ...editorDefaults, temperature: 26, saturation: 12, brightness: 4 },
  Mono: { ...editorDefaults, contrast: 15, grayscale: 100, sharpness: 15 },
  Vintage: { ...editorDefaults, sepia: 45, saturation: -20, contrast: -8, temperature: 10 },
  Grayscale: { ...editorDefaults, grayscale: 100, contrast: 10 },
  Cinematic: { ...editorDefaults, contrast: 20, saturation: -12, highlights: -20, shadows: -12, temperature: -10 },
}
export const EDITOR_FORMATS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export function validateAdjustments(adjustments) {
  for (const { key, min, max } of editorControls) {
    const value = adjustments[key]
    if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${key} is outside its supported range.`)
  }
}

export function autoEnhance(image) {
  const canvas = document.createElement('canvas')
  canvas.width = 64; canvas.height = 64
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas editing is unavailable in this browser.')
  context.drawImage(image, 0, 0, 64, 64)
  const pixels = context.getImageData(0, 0, 64, 64).data
  let brightness = 0, count = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 16) continue
    brightness += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]
    count++
  }
  const average = count ? brightness / count : 128
  return { ...editorDefaults, brightness: Math.round(Math.max(-20, Math.min(20, (128 - average) / 4))), contrast: 8, saturation: 6, sharpness: 12 }
}

export function renderEditedImage(image, adjustments, mime = 'image/png', previewMax = null) {
  validateAdjustments(adjustments)
  if (!(mime in EDITOR_FORMATS)) throw new Error('Choose PNG, JPG, or WebP output.')
  if (!image || !validDimensions(image.naturalWidth, image.naturalHeight)) throw new Error('This image has unsupported dimensions.')
  const factor = previewMax ? Math.min(1, previewMax / Math.max(image.naturalWidth, image.naturalHeight)) : 1
  const width = Math.max(1, Math.round(image.naturalWidth * factor)), height = Math.max(1, Math.round(image.naturalHeight * factor))
  if (width * height > 40_000_000) throw new Error('This image is too large for browser editing. Try a smaller source image.')
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: adjustments.exposure !== 0 || adjustments.highlights !== 0 || adjustments.shadows !== 0 || adjustments.temperature !== 0 || adjustments.sharpness !== 0 })
  if (!ctx) throw new Error('Canvas editing is unavailable in this browser.')
  if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height) }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  ctx.filter = `brightness(${100 + adjustments.brightness}%) contrast(${100 + adjustments.contrast}%) saturate(${100 + adjustments.saturation}%) grayscale(${adjustments.grayscale}%) sepia(${adjustments.sepia}%) blur(${adjustments.blur * factor}px)`
  ctx.drawImage(image, 0, 0, width, height)
  ctx.filter = 'none'
  if (adjustments.exposure || adjustments.highlights || adjustments.shadows || adjustments.temperature || adjustments.sharpness) {
    const pixels = ctx.getImageData(0, 0, width, height)
    const data = pixels.data
    const exposure = Math.pow(2, adjustments.exposure / 100)
    const warmth = adjustments.temperature * 0.7
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue
      const luminance = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255
      const tonalShift = adjustments.shadows * (1 - luminance) ** 2 * 0.45 + adjustments.highlights * luminance ** 2 * 0.45
      data[i] = Math.max(0, Math.min(255, data[i] * exposure + warmth + tonalShift))
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] * exposure + warmth * 0.1 + tonalShift))
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] * exposure - warmth + tonalShift))
    }
    if (adjustments.sharpness) {
      const source = new Uint8ClampedArray(data)
      const amount = adjustments.sharpness / 100
      for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
        const i = (y * width + x) * 4
        if (source[i + 3] === 0) continue
        for (let channel = 0; channel < 3; channel++) {
          const center = source[i + channel]
          const neighbors = source[i - 4 + channel] + source[i + 4 + channel] + source[i - width * 4 + channel] + source[i + width * 4 + channel]
          data[i + channel] = Math.max(0, Math.min(255, center * (1 + 4 * amount) - neighbors * amount))
        }
      }
    }
    ctx.putImageData(pixels, 0, 0)
  }
  return canvas
}

export async function exportEditedImage(image, adjustments, mime, quality) {
  if (!Number.isFinite(quality) || quality < 0.1 || quality > 1) throw new Error('Quality must be between 10% and 100%.')
  return encodeCanvas(renderEditedImage(image, adjustments, mime), mime, quality)
}
