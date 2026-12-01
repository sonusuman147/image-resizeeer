import { validDimensions } from './resizeImage.js'
import { encodeCanvas } from './passportPhoto.js'

export const COLLAGE_FORMATS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
export const COLLAGE_LAYOUTS = [
  { value: 'horizontal', label: 'Horizontal merge' }, { value: 'vertical', label: 'Vertical merge' },
  { value: 'grid', label: 'Grid' }, { value: 'hero-left', label: 'Feature left' },
  { value: 'hero-top', label: 'Feature top' }, { value: 'freeform', label: 'Custom freeform' },
]
export const defaultItemSettings = { zoom: 1, x: 0.5, y: 0.5, crop: 'fill', frame: { x: 10, y: 10, width: 80, height: 80 } }

export function collageSettings(settings) {
  const width = Number(settings.width), height = Number(settings.height)
  if (!validDimensions(width, height) || width * height > 40_000_000) throw new Error('Output must be 1–16,384 px per side and at most 40 megapixels.')
  if (!COLLAGE_LAYOUTS.some(layout => layout.value === settings.layout)) throw new Error('Choose a supported layout.')
  const spacing = Number(settings.spacing), radius = Number(settings.radius), border = Number(settings.border), columns = Number(settings.columns)
  if (![spacing, radius, border].every(value => Number.isSafeInteger(value) && value >= 0 && value <= 1000)) throw new Error('Spacing, corners, and border must be 0–1000 px.')
  if (!Number.isSafeInteger(columns) || columns < 1 || columns > 10) throw new Error('Grid columns must be 1–10.')
  if (![settings.background, settings.borderColor].every(value => /^#[0-9a-f]{6}$/i.test(value))) throw new Error('Choose valid colors.')
  if (!(settings.format in COLLAGE_FORMATS)) throw new Error('Choose PNG, JPG, or WebP output.')
  const quality = Number(settings.quality)
  if (!Number.isFinite(quality) || quality < 10 || quality > 100) throw new Error('Quality must be 10–100%.')
  return { width, height, spacing, radius, border, columns, quality: quality / 100 }
}

export function collageFrames(items, settings, width, height, spacing) {
  const count = items.length
  if (!count) return []
  const cell = (x, y, w, h) => {
    if (w < 1 || h < 1) throw new Error('The spacing leaves no room for one or more images.')
    return { x, y, width: w, height: h }
  }
  if (settings.layout === 'freeform') return items.map(item => {
    const frame = item.frame || defaultItemSettings.frame
    const values = [frame.x, frame.y, frame.width, frame.height].map(Number)
    if (values.some(value => !Number.isFinite(value) || value < 0 || value > 100) || values[2] <= 0 || values[3] <= 0 || values[0] + values[2] > 100 || values[1] + values[3] > 100) throw new Error('Custom frames must fit within the canvas and have positive size.')
    return cell(width * values[0] / 100, height * values[1] / 100, width * values[2] / 100, height * values[3] / 100)
  })
  if (settings.layout === 'horizontal') {
    const w = (width - spacing * (count + 1)) / count
    return items.map((_, index) => cell(spacing + index * (w + spacing), spacing, w, height - spacing * 2))
  }
  if (settings.layout === 'vertical') {
    const h = (height - spacing * (count + 1)) / count
    return items.map((_, index) => cell(spacing, spacing + index * (h + spacing), width - spacing * 2, h))
  }
  if (settings.layout === 'grid') {
    const columns = Math.min(Number(settings.columns), count), rows = Math.ceil(count / columns)
    const w = (width - spacing * (columns + 1)) / columns, h = (height - spacing * (rows + 1)) / rows
    return items.map((_, index) => cell(spacing + index % columns * (w + spacing), spacing + Math.floor(index / columns) * (h + spacing), w, h))
  }
  if (count === 1) return [cell(spacing, spacing, width - spacing * 2, height - spacing * 2)]
  if (settings.layout === 'hero-left') {
    const left = (width - spacing * 3) * 0.58, right = width - spacing * 3 - left
    const sideHeight = (height - spacing * count) / (count - 1)
    return [cell(spacing, spacing, left, height - spacing * 2), ...items.slice(1).map((_, index) => cell(left + spacing * 2, spacing + index * (sideHeight + spacing), right, sideHeight))]
  }
  if (settings.layout === 'hero-top') {
    const top = (height - spacing * 3) * 0.58, bottom = height - spacing * 3 - top
    const sideWidth = (width - spacing * count) / (count - 1)
    return [cell(spacing, spacing, width - spacing * 2, top), ...items.slice(1).map((_, index) => cell(spacing + index * (sideWidth + spacing), top + spacing * 2, sideWidth, bottom))]
  }
  throw new Error('Choose a supported layout.')
}

function roundedRect(ctx, rect, radius) {
  const r = Math.min(radius, rect.width / 2, rect.height / 2)
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.width, rect.height, r)
}

export function renderCollage(items, settings, previewMax = null) {
  if (!items.length) throw new Error('Add at least one image.')
  const selected = collageSettings(settings)
  const factor = previewMax ? Math.min(1, previewMax / Math.max(selected.width, selected.height)) : 1
  const width = Math.max(1, Math.round(selected.width * factor)), height = Math.max(1, Math.round(selected.height * factor))
  const spacing = selected.spacing * factor, radius = selected.radius * factor, border = selected.border * factor
  const frames = collageFrames(items, settings, width, height, spacing)
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas is unavailable.')
  if (!settings.transparent || settings.format === 'image/jpeg') { ctx.fillStyle = settings.background; ctx.fillRect(0, 0, width, height) }
  items.forEach((item, index) => {
    const rect = frames[index], image = item.img
    if (!image || !image.naturalWidth || !image.naturalHeight) throw new Error('One of the images is unreadable.')
    const zoom = Number(item.zoom), x = Number(item.x), y = Number(item.y)
    if (!Number.isFinite(zoom) || zoom < 1 || zoom > 4 || ![x, y].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) throw new Error('Choose a valid image crop and zoom.')
    if (!['fit', 'fill'].includes(item.crop)) throw new Error('Choose Fit or Fill for each image.')
    ctx.save(); roundedRect(ctx, rect, radius); ctx.clip()
    const scale = (item.crop === 'fill' ? Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight) : Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight)) * zoom
    const drawWidth = image.naturalWidth * scale, drawHeight = image.naturalHeight * scale
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, rect.x + (rect.width - drawWidth) * x, rect.y + (rect.height - drawHeight) * y, drawWidth, drawHeight)
    ctx.restore()
    if (border) { const stroke = Math.min(border, rect.width / 2, rect.height / 2); ctx.save(); roundedRect(ctx, { x: rect.x + stroke / 2, y: rect.y + stroke / 2, width: rect.width - stroke, height: rect.height - stroke }, Math.max(0, radius - stroke / 2)); ctx.strokeStyle = settings.borderColor; ctx.lineWidth = stroke; ctx.stroke(); ctx.restore() }
  })
  return canvas
}

export async function exportCollage(items, settings) {
  const selected = collageSettings(settings)
  return encodeCanvas(renderCollage(items, settings), settings.format, selected.quality)
}
