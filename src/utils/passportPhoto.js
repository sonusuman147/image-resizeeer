import { validDimensions } from './resizeImage.js'

export const PAPER_SIZES = { A4: [210, 297], A5: [148, 210], Letter: [215.9, 279.4], '4 × 6 in': [101.6, 152.4] }
export const toMillimeters = (value, unit, dpi) => unit === 'mm' ? value : unit === 'cm' ? value * 10 : unit === 'in' ? value * 25.4 : value * 25.4 / dpi
export const toPixels = (value, unit, dpi) => Math.round(toMillimeters(value, unit, dpi) * dpi / 25.4)

export function photoSettings({ width, height, unit, dpi, background }) {
  const w = Number(width), h = Number(height), resolution = Number(dpi)
  if (!Number.isFinite(resolution) || resolution < 72 || resolution > 600) throw new Error('DPI must be between 72 and 600.')
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) throw new Error('Enter positive photo dimensions.')
  if (!['px', 'mm', 'cm', 'in'].includes(unit)) throw new Error('Choose a supported dimension unit.')
  const pxWidth = toPixels(w, unit, resolution), pxHeight = toPixels(h, unit, resolution)
  if (!validDimensions(pxWidth, pxHeight)) throw new Error('Photo dimensions exceed the supported canvas size.')
  if (!/^#[0-9a-f]{6}$/i.test(background)) throw new Error('Choose a valid background color.')
  return { pxWidth, pxHeight, mmWidth: toMillimeters(w, unit, resolution), mmHeight: toMillimeters(h, unit, resolution) }
}

export function renderPhoto(image, settings, position, zoom = 1, previewMax = null) {
  const { pxWidth, pxHeight } = photoSettings(settings)
  if (!image || !image.naturalWidth || !image.naturalHeight) throw new Error('Upload a readable photo.')
  if (!Number.isFinite(zoom) || zoom < 1 || zoom > 5 || ![position.x, position.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) throw new Error('Choose a valid crop position and zoom.')
  const scale = previewMax ? Math.min(1, previewMax / Math.max(pxWidth, pxHeight)) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(pxWidth * scale)); canvas.height = Math.max(1, Math.round(pxHeight * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable.')
  ctx.fillStyle = settings.background; ctx.fillRect(0, 0, canvas.width, canvas.height)
  const fit = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight) * zoom
  const drawWidth = image.naturalWidth * fit, drawHeight = image.naturalHeight * fit
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, -(drawWidth - canvas.width) * position.x, -(drawHeight - canvas.height) * position.y, drawWidth, drawHeight)
  return canvas
}

export function encodeCanvas(canvas, mime, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image export failed.')), mime, quality)).then(blob => {
    if (blob.type !== mime) throw new Error('This browser cannot export the selected format.')
    return blob
  })
}

export async function exportPhoto(canvas, mime, quality, targetKB) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) throw new Error('Choose PNG, JPG, or WebP.')
  const target = Number(targetKB)
  if (targetKB !== '' && (!Number.isFinite(target) || target < 1 || target > 20000)) throw new Error('Target size must be 1–20,000 KB.')
  if (mime === 'image/png' && targetKB !== '') throw new Error('Target size compression requires JPG or WebP. PNG has no quality setting.')
  if (targetKB === '') return { blob: await encodeCanvas(canvas, mime, quality), achieved: true }
  const limit = target * 1024
  let best = await encodeCanvas(canvas, mime, 0.1)
  if (best.size > limit) return { blob: best, achieved: false }
  let low = 0.1, high = quality
  for (let i = 0; i < 10; i++) {
    const mid = (low + high) / 2
    const candidate = await encodeCanvas(canvas, mime, mid)
    if (candidate.size <= limit) { best = candidate; low = mid } else high = mid
  }
  return { blob: best, achieved: true }
}

export function sheetLayout(photoMmWidth, photoMmHeight, paper, copies, gap = 2, margin = 5) {
  const dimensions = PAPER_SIZES[paper]
  if (!dimensions) throw new Error('Choose a supported paper size.')
  const count = Number(copies)
  if (!Number.isSafeInteger(count) || count < 1 || count > 100) throw new Error('Choose 1 to 100 copies.')
  const columns = Math.floor((dimensions[0] - margin * 2 + gap) / (photoMmWidth + gap))
  const rows = Math.floor((dimensions[1] - margin * 2 + gap) / (photoMmHeight + gap))
  if (columns < 1 || rows < 1) throw new Error('The photo does not fit on this paper with 5 mm margins.')
  return { paperWidth: dimensions[0], paperHeight: dimensions[1], columns, rows, perPage: columns * rows, pages: Math.ceil(count / (columns * rows)), copies: count, gap, margin }
}

export async function exportSheetImage(photoCanvas, dimensions, paper, copies, dpi) {
  const layout = sheetLayout(dimensions.mmWidth, dimensions.mmHeight, paper, copies)
  if (layout.pages > 1) throw new Error('Image sheets support one page. Choose fewer copies or download a PDF.')
  const width = Math.round(layout.paperWidth * dpi / 25.4), height = Math.round(layout.paperHeight * dpi / 25.4)
  if (!validDimensions(width, height)) throw new Error('Paper resolution exceeds the supported canvas size. Lower the DPI or use PDF.')
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas is unavailable.')
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height)
  for (let i = 0; i < copies; i++) {
    const x = (layout.margin + i % layout.columns * (dimensions.mmWidth + layout.gap)) * dpi / 25.4
    const y = (layout.margin + Math.floor(i / layout.columns) * (dimensions.mmHeight + layout.gap)) * dpi / 25.4
    ctx.drawImage(photoCanvas, x, y, dimensions.mmWidth * dpi / 25.4, dimensions.mmHeight * dpi / 25.4)
  }
  return encodeCanvas(canvas, 'image/png')
}

export async function exportSheetPdf(photoCanvas, dimensions, paper, copies) {
  const layout = sheetLayout(dimensions.mmWidth, dimensions.mmHeight, paper, copies)
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'mm', format: [layout.paperWidth, layout.paperHeight], orientation: layout.paperWidth > layout.paperHeight ? 'landscape' : 'portrait', compress: true })
  const data = photoCanvas.toDataURL('image/png')
  for (let i = 0; i < copies; i++) {
    const page = Math.floor(i / layout.perPage), slot = i % layout.perPage
    if (slot === 0 && page > 0) pdf.addPage([layout.paperWidth, layout.paperHeight])
    const x = layout.margin + slot % layout.columns * (dimensions.mmWidth + layout.gap)
    const y = layout.margin + Math.floor(slot / layout.columns) * (dimensions.mmHeight + layout.gap)
    pdf.addImage(data, 'PNG', x, y, dimensions.mmWidth, dimensions.mmHeight)
  }
  return pdf.output('blob')
}
