import { editorDefaults, renderEditedImage } from './photoEditor'

export const effectDefaults = { ...editorDefaults, tint: 0, blackWhite: 0, noise: 0, mosaic: 0, paper: 0, scanned: 0, vintage: 0, intensity: 100 }
export const effectControls = [
  ['brightness', 'Brightness', -100, 100], ['contrast', 'Contrast', -100, 100], ['saturation', 'Saturation', -100, 100],
  ['exposure', 'Exposure', -200, 200], ['temperature', 'Temperature', -100, 100], ['tint', 'Tint', -100, 100],
  ['grayscale', 'Grayscale', 0, 100], ['blackWhite', 'Black and white', 0, 100], ['sepia', 'Sepia', 0, 100],
  ['vintage', 'Vintage', 0, 100], ['paper', 'Paper', 0, 100], ['scanned', 'Scanned document', 0, 100],
  ['blur', 'Blur', 0, 20], ['sharpness', 'Sharpen', 0, 100], ['noise', 'Noise', 0, 100], ['mosaic', 'Mosaic', 0, 50],
]
export const effectPresets = {
  Original: effectDefaults,
  'Clean scan': { ...effectDefaults, scanned: 85, sharpness: 25 },
  Paper: { ...effectDefaults, paper: 75, temperature: 12 },
  Vintage: { ...effectDefaults, vintage: 70, sepia: 20 },
  Mono: { ...effectDefaults, blackWhite: 85 },
}

export function hasEffects(settings) { return effectControls.some(([key]) => Number(settings[key]) !== 0) }

export function renderScreenshotEffects(source, settings, region = null, maxSize = null) {
  const factor = maxSize ? Math.min(1, maxSize / Math.max(source.width, source.height)) : 1
  const width = Math.max(1, Math.round(source.width * factor)), height = Math.max(1, Math.round(source.height * factor))
  const original = document.createElement('canvas'); original.width = width; original.height = height
  original.getContext('2d').drawImage(source, 0, 0, width, height)
  if (!hasEffects(settings) || Number(settings.intensity) === 0) return original
  const strength = Math.max(0, Math.min(1, Number(settings.intensity) / 100))
  const adjustments = { ...editorDefaults }
  for (const key of Object.keys(adjustments)) adjustments[key] = Number(settings[key] || 0)
  const edited = renderEditedImage(Object.assign(original, { naturalWidth: width, naturalHeight: height }), adjustments)
  const ctx = edited.getContext('2d', { willReadFrequently: true })
  const pixels = ctx.getImageData(0, 0, width, height), data = pixels.data
  const tint = Number(settings.tint || 0) * 0.7, bw = Number(settings.blackWhite || 0) / 100
  const paper = Number(settings.paper || 0) / 100, scan = Number(settings.scanned || 0) / 100, vintage = Number(settings.vintage || 0) / 100
  const noise = Number(settings.noise || 0) / 100
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4
    if (!data[i + 3]) continue
    let r = data[i], g = data[i + 1], b = data[i + 2]
    const gray = .2126 * r + .7152 * g + .0722 * b
    if (bw) { const v = gray < 128 ? 25 : 245; r += (v - r) * bw; g += (v - g) * bw; b += (v - b) * bw }
    if (scan) { const v = gray < 155 ? gray * .48 : 255 - (255 - gray) * .24; r += (v - r) * scan; g += (v - g) * scan; b += (v - b) * scan }
    if (paper) { r += (244 - r) * paper * .25; g += (235 - g) * paper * .22; b += (210 - b) * paper * .25 }
    if (vintage) { r += (Math.min(255, r * .93 + 27) - r) * vintage; g += (g * .88 + 15 - g) * vintage; b += (b * .75 + 7 - b) * vintage }
    g += tint; r -= tint * .35; b -= tint * .35
    const grain = (((x * 73856093 ^ y * 19349663) >>> 0) % 257 - 128) * noise * .28
    data[i] = r + grain; data[i + 1] = g + grain; data[i + 2] = b + grain
  }
  ctx.putImageData(pixels, 0, 0)
  const mosaic = Number(settings.mosaic || 0)
  if (mosaic > 0) {
    const block = Math.max(2, Math.round(mosaic * factor))
    const small = document.createElement('canvas'); small.width = Math.max(1, Math.ceil(width / block)); small.height = Math.max(1, Math.ceil(height / block))
    small.getContext('2d').drawImage(edited, 0, 0, small.width, small.height)
    ctx.imageSmoothingEnabled = false; ctx.drawImage(small, 0, 0, small.width, small.height, 0, 0, width, height)
    small.width = small.height = 0
  }
  const output = document.createElement('canvas'); output.width = width; output.height = height
  const out = output.getContext('2d'); out.drawImage(original, 0, 0)
  out.save()
  if (region?.width > 0 && region?.height > 0) { out.beginPath(); out.rect(region.x * factor, region.y * factor, region.width * factor, region.height * factor); out.clip() }
  out.globalAlpha = strength; out.drawImage(edited, 0, 0); out.restore()
  edited.width = edited.height = 0; original.width = original.height = 0
  return output
}
