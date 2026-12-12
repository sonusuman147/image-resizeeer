import { validDimensions } from './resizeImage.js'
import { encodeCanvas } from './passportPhoto.js'

export const BACKGROUND_FORMATS = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }

export function renderBackground(image, mask, options, backgroundImage = null, previewMax = null) {
  if (!image || !validDimensions(image.naturalWidth, image.naturalHeight)) throw new Error('The source image has unsupported dimensions.')
  if (!mask || !mask.width || !mask.height || mask.values.length !== mask.width * mask.height) throw new Error('Run background removal first.')
  if (!['transparent', 'solid', 'gradient', 'image'].includes(options.mode)) throw new Error('Choose a background style.')
  if (!(options.format in BACKGROUND_FORMATS)) throw new Error('Choose PNG, WebP, or JPG output.')
  if (options.mode === 'transparent' && options.format === 'image/jpeg') throw new Error('JPG cannot preserve transparency. Choose PNG or WebP.')
  if (options.mode === 'image' && !backgroundImage) throw new Error('Choose a replacement background image.')
  if (!/^#[0-9a-f]{6}$/i.test(options.color)) throw new Error('Choose a valid background color.')
  const factor = previewMax ? Math.min(1, previewMax / Math.max(image.naturalWidth, image.naturalHeight)) : 1
  const width = Math.max(1, Math.round(image.naturalWidth * factor)), height = Math.max(1, Math.round(image.naturalHeight * factor))
  if (width * height > 40_000_000) throw new Error('This image is too large for browser compositing. Try a smaller source image.')
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas is unavailable.')
  if (options.mode === 'solid' || options.format === 'image/jpeg') { ctx.fillStyle = options.color; ctx.fillRect(0, 0, width, height) }
  if (options.mode === 'gradient') {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, options.color)
    gradient.addColorStop(1, options.endColor || '#818cf8')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  }
  if (options.mode === 'image') {
    const scale = Math.max(width / backgroundImage.naturalWidth, height / backgroundImage.naturalHeight)
    const w = backgroundImage.naturalWidth * scale, h = backgroundImage.naturalHeight * scale
    ctx.drawImage(backgroundImage, (width - w) / 2, (height - h) / 2, w, h)
  }
  const maskCanvas = document.createElement('canvas'); maskCanvas.width = mask.width; maskCanvas.height = mask.height
  const maskCtx = maskCanvas.getContext('2d'); if (!maskCtx) throw new Error('Canvas is unavailable.')
  const maskPixels = maskCtx.createImageData(mask.width, mask.height)
  for (let i = 0; i < mask.values.length; i++) {
    const span = (options.softness ?? 70) / 100
    const threshold = (options.threshold ?? 50) / 100
    const value = mask.values[i]
    const p = value === 0 || value === 1 ? value : Math.min(1, Math.max(0, (value - threshold) / span + 0.5))
    maskPixels.data[i * 4 + 3] = Math.round((p * p * (3 - 2 * p)) * 255)
  }
  maskCtx.putImageData(maskPixels, 0, 0)
  const subject = document.createElement('canvas'); subject.width = width; subject.height = height
  const subjectCtx = subject.getContext('2d'); if (!subjectCtx) throw new Error('Canvas is unavailable.')
  subjectCtx.drawImage(image, 0, 0, width, height)
  subjectCtx.globalCompositeOperation = 'destination-in'
  subjectCtx.imageSmoothingEnabled = true; subjectCtx.imageSmoothingQuality = 'high'
  subjectCtx.drawImage(maskCanvas, 0, 0, width, height)
  ctx.drawImage(subject, 0, 0)
  return canvas
}

export async function exportBackground(image, mask, options, backgroundImage) {
  return encodeCanvas(renderBackground(image, mask, options, backgroundImage), options.format, 0.92)
}
