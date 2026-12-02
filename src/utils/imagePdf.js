import { validDimensions } from './resizeImage.js'
import { safeFilename } from './safeFile.js'
import { encodeCanvas } from './passportPhoto.js'

export const PDF_PAPERS = { A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4] }

export function pageSettings(settings) {
  const base = settings.paper === 'Custom' ? [Number(settings.customWidth), Number(settings.customHeight)] : PDF_PAPERS[settings.paper]
  if (!base || base.some(value => !Number.isFinite(value) || value < 25 || value > 1000)) throw new Error('Page dimensions must be 25–1000 mm.')
  if (!['portrait', 'landscape'].includes(settings.orientation)) throw new Error('Choose portrait or landscape orientation.')
  const [width, height] = settings.orientation === 'landscape' ? [Math.max(...base), Math.min(...base)] : [Math.min(...base), Math.max(...base)]
  const margin = Number(settings.margin)
  if (!Number.isFinite(margin) || margin < 0 || margin > 100 || margin * 2 >= Math.min(width, height)) throw new Error('Margins must leave space for the image.')
  if (!['fit', 'fill'].includes(settings.placement)) throw new Error('Choose Fit or Fill placement.')
  const quality = Number(settings.quality), resolution = Number(settings.resolution)
  if (!Number.isFinite(quality) || quality < 10 || quality > 100) throw new Error('Image quality must be 10–100%.')
  if (!Number.isFinite(resolution) || resolution < 72 || resolution > 300) throw new Error('Resolution must be 72–300 DPI.')
  return { width, height, margin, placement: settings.placement, quality: quality / 100, resolution, encoding: settings.encoding }
}

export function placementRect(imageWidth, imageHeight, page) {
  if (![imageWidth, imageHeight].every(value => Number.isFinite(value) && value > 0)) throw new Error('The source image has invalid dimensions.')
  const boxWidth = page.width - page.margin * 2, boxHeight = page.height - page.margin * 2
  const scale = page.placement === 'fill' ? Math.max(boxWidth / imageWidth, boxHeight / imageHeight) : Math.min(boxWidth / imageWidth, boxHeight / imageHeight)
  const width = imageWidth * scale, height = imageHeight * scale
  return { x: page.margin + (boxWidth - width) / 2, y: page.margin + (boxHeight - height) / 2, width, height, boxWidth, boxHeight }
}

export async function imagePageData(image, page) {
  const width = Math.max(1, Math.round(page.width * page.resolution / 25.4))
  const height = Math.max(1, Math.round(page.height * page.resolution / 25.4))
  if (!validDimensions(width, height)) throw new Error('This page size and resolution exceed the browser canvas limit.')
  if (!['jpeg', 'png'].includes(page.encoding)) throw new Error('Choose JPEG or PNG image encoding.')
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable.')
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height)
  const rect = placementRect(image.naturalWidth, image.naturalHeight, page)
  const pixelsPerMm = page.resolution / 25.4
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  if (page.placement === 'fill') {
    ctx.beginPath(); ctx.rect(page.margin * pixelsPerMm, page.margin * pixelsPerMm, rect.boxWidth * pixelsPerMm, rect.boxHeight * pixelsPerMm); ctx.clip()
  }
  ctx.drawImage(image, rect.x * pixelsPerMm, rect.y * pixelsPerMm, rect.width * pixelsPerMm, rect.height * pixelsPerMm)
  const mime = page.encoding === 'png' ? 'image/png' : 'image/jpeg'
  const blob = await encodeCanvas(canvas, mime, page.quality)
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime }
}

export async function buildPdf(items, settings, onProgress = () => {}) {
  if (!items.length) throw new Error('Add at least one image.')
  const page = pageSettings(settings)
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'mm', format: [page.width, page.height], orientation: page.width > page.height ? 'landscape' : 'portrait', compress: true })
  for (let index = 0; index < items.length; index++) {
    if (index) pdf.addPage([page.width, page.height], page.width > page.height ? 'landscape' : 'portrait')
    const data = await imagePageData(items[index].image, page)
    pdf.addImage(data.bytes, data.mime === 'image/png' ? 'PNG' : 'JPEG', 0, 0, page.width, page.height)
    onProgress(index + 1, items.length)
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  return pdf.output('blob')
}

export function safePdfName(value) {
  return safeFilename(String(value || '').trim().replace(/\.pdf$/i, ''), 'images') + '.pdf'
}
