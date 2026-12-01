import { compressImage } from './compressImage.js'
import { loadImage, resizeToBlob, validDimensions } from './resizeImage.js'

export const BATCH_FORMATS = [
  { mime: 'image/png', extension: 'png', label: 'PNG' },
  { mime: 'image/jpeg', extension: 'jpg', label: 'JPG' },
  { mime: 'image/webp', extension: 'webp', label: 'WebP' },
]

export function outputName(fileName, settings, overrides, extension) {
  const original = fileName.replace(/\.[^/.]+$/, '')
  const base = (overrides.filename || `${settings.prefix}${original}${settings.suffix}`).trim()
  const safe = base.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/^\.+/, '').trim() || 'image'
  return `${safe}.${extension}`
}

export function uniqueZipName(name, used) {
  const dot = name.lastIndexOf('.')
  const stem = name.slice(0, dot)
  const extension = name.slice(dot)
  let candidate = name
  let count = 2
  while (used.has(candidate.toLowerCase())) candidate = `${stem} (${count++})${extension}`
  used.add(candidate.toLowerCase())
  return candidate
}

export function resolveSettings(settings, overrides, sourceWidth, sourceHeight) {
  const format = BATCH_FORMATS.find(item => item.mime === (overrides.format || settings.format))
  if (!format) throw new Error('Choose a supported output format.')
  const widthValue = overrides.width || settings.width
  const heightValue = overrides.height || settings.height
  let width = widthValue ? Number(widthValue) : null
  let height = heightValue ? Number(heightValue) : null
  if (width !== null && (!Number.isSafeInteger(width) || width < 1)) throw new Error('Width must be a positive whole number.')
  if (height !== null && (!Number.isSafeInteger(height) || height < 1)) throw new Error('Height must be a positive whole number.')
  if (width === null && height === null) { width = sourceWidth; height = sourceHeight }
  else if (width === null) width = Math.max(1, Math.round(height * sourceWidth / sourceHeight))
  else if (height === null) height = Math.max(1, Math.round(width * sourceHeight / sourceWidth))
  if (!validDimensions(width, height)) throw new Error('Output dimensions exceed the 16,384 pixel or 268 megapixel limit.')
  const quality = Number(overrides.quality || settings.quality)
  if (!Number.isFinite(quality) || quality < 1 || quality > 100) throw new Error('Quality must be between 1% and 100%.')
  const targetValue = overrides.targetKb || settings.targetKb
  const targetBytes = targetValue ? Number(targetValue) * 1024 : undefined
  if (targetBytes !== undefined && (!Number.isFinite(targetBytes) || targetBytes < 1 || targetBytes > 100 * 1024 * 1024)) throw new Error('Target size must be between 1 byte and 100 MB.')
  return { width, height, format, quality: quality / 100, targetBytes }
}

export async function processBatchImage(file, settings, overrides) {
  const loaded = await loadImage(file)
  let intermediateUrl = null
  try {
    const selected = resolveSettings(settings, overrides, loaded.img.naturalWidth, loaded.img.naturalHeight)
    const needsResize = selected.width !== loaded.img.naturalWidth || selected.height !== loaded.img.naturalHeight
    let image = loaded.img
    if (needsResize && selected.targetBytes !== undefined) {
      const intermediate = await resizeToBlob({ img: image, width: selected.width, height: selected.height, mimeType: selected.format.mime, quality: selected.quality, mode: 'fit', background: selected.format.mime === 'image/jpeg' ? '#ffffff' : null })
      URL.revokeObjectURL(intermediate.url)
      const intermediateFile = new File([intermediate.blob], 'intermediate', { type: selected.format.mime })
      const decoded = await loadImage(intermediateFile)
      intermediateUrl = decoded.url
      image = decoded.img
    }
    let result
    if (selected.targetBytes !== undefined) {
      result = await compressImage({ img: image, mime: selected.format.mime, quality: selected.quality, targetBytes: selected.targetBytes, minQuality: Math.min(selected.quality, 0.4), maxQuality: selected.quality, reduceDimensions: true, minScale: 0.5 })
    } else {
      const resized = await resizeToBlob({ img: image, width: selected.width, height: selected.height, mimeType: selected.format.mime, quality: selected.quality, mode: 'fit', background: selected.format.mime === 'image/jpeg' ? '#ffffff' : null })
      URL.revokeObjectURL(resized.url)
      result = { blob: resized.blob, width: selected.width, height: selected.height, achieved: true }
    }
    return { ...result, name: outputName(file.name, settings, overrides, selected.format.extension) }
  } finally {
    URL.revokeObjectURL(loaded.url)
    if (intermediateUrl) URL.revokeObjectURL(intermediateUrl)
  }
}
