import { validDimensions } from './resizeImage.js'
import { encodeCanvas } from './passportPhoto.js'

export const WATERMARK_FORMATS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
export const WATERMARK_FONTS = { Arial: 'Arial, sans-serif', Georgia: 'Georgia, serif', Verdana: 'Verdana, sans-serif', 'Times New Roman': '"Times New Roman", serif', Courier: '"Courier New", monospace' }
export const WATERMARK_ALIGNMENTS = {
  'Top left': [0.12, 0.12], 'Top center': [0.5, 0.12], 'Top right': [0.88, 0.12],
  'Middle left': [0.12, 0.5], Center: [0.5, 0.5], 'Middle right': [0.88, 0.5],
  'Bottom left': [0.12, 0.88], 'Bottom center': [0.5, 0.88], 'Bottom right': [0.88, 0.88],
}
export const initialWatermark = { kind: 'text', text: 'PixelFit Studio', font: 'Arial', size: 5, color: '#ffffff', opacity: 60, rotation: 0, alignment: 'Bottom right', x: 0.88, y: 0.88, tiled: false, spacing: 25, format: 'image/png', quality: 90 }
export const clamp01 = value => Math.min(1, Math.max(0, value))

export function validateWatermark(settings, logo) {
  if (!['text', 'logo'].includes(settings.kind)) throw new Error('Choose text or logo watermark.')
  if (settings.kind === 'text' && (!settings.text.trim() || settings.text.length > 200)) throw new Error('Enter watermark text up to 200 characters.')
  if (settings.kind === 'logo' && !logo) throw new Error('Upload a logo watermark.')
  if (!(settings.font in WATERMARK_FONTS)) throw new Error('Choose a supported font.')
  if (!/^#[0-9a-f]{6}$/i.test(settings.color)) throw new Error('Choose a valid text color.')
  if (![settings.size, settings.opacity, settings.rotation, settings.x, settings.y, settings.spacing, settings.quality].every(Number.isFinite)) throw new Error('Enter valid watermark settings.')
  if (settings.size < 1 || settings.size > 80 || settings.opacity < 0 || settings.opacity > 100 || settings.rotation < -180 || settings.rotation > 180 || settings.x < 0 || settings.x > 1 || settings.y < 0 || settings.y > 1 || settings.spacing < 5 || settings.spacing > 100 || settings.quality < 10 || settings.quality > 100) throw new Error('Watermark settings are outside the supported range.')
  if (!(settings.format in WATERMARK_FORMATS)) throw new Error('Choose PNG, JPG, or WebP output.')
}

export function renderWatermark(image, settings, logo = null, previewMax = null) {
  validateWatermark(settings, logo)
  if (!image || !validDimensions(image.naturalWidth, image.naturalHeight)) throw new Error('The source image has unsupported dimensions.')
  const scale = previewMax ? Math.min(1, previewMax / Math.max(image.naturalWidth, image.naturalHeight)) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable.')
  if (settings.format === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height) }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  const sizePx = canvas.width * settings.size / 100
  const logoWidth = sizePx, logoHeight = logo ? logoWidth * logo.naturalHeight / logo.naturalWidth : 0
  const fontSize = Math.max(1, sizePx)
  ctx.font = `600 ${fontSize}px ${WATERMARK_FONTS[settings.font]}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const markWidth = settings.kind === 'logo' ? logoWidth : ctx.measureText(settings.text).width
  const markHeight = settings.kind === 'logo' ? logoHeight : fontSize * 1.2
  const drawAt = (x, y) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(settings.rotation * Math.PI / 180); ctx.globalAlpha = settings.opacity / 100
    if (settings.kind === 'logo') ctx.drawImage(logo, -logoWidth / 2, -logoHeight / 2, logoWidth, logoHeight)
    else { ctx.fillStyle = settings.color; ctx.fillText(settings.text, 0, 0) }
    ctx.restore()
  }
  if (settings.tiled) {
    const stepX = Math.max(markWidth + canvas.width * settings.spacing / 100, 12)
    const stepY = Math.max(markHeight + canvas.height * settings.spacing / 100, 12)
    const offsetX = settings.x * stepX, offsetY = settings.y * stepY
    for (let y = offsetY - stepY; y < canvas.height + stepY; y += stepY) {
      const row = Math.round((y - offsetY) / stepY)
      for (let x = offsetX - stepX + (row % 2 ? stepX / 2 : 0); x < canvas.width + stepX; x += stepX) drawAt(x, y)
    }
  } else drawAt(canvas.width * settings.x, canvas.height * settings.y)
  return canvas
}

export async function exportWatermark(image, settings, logo) {
  const canvas = renderWatermark(image, settings, logo)
  return encodeCanvas(canvas, settings.format, settings.quality / 100)
}

export function watermarkFilename(name, format) {
  const base = name.replace(/\.[^/.]+$/, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/^\.+/, '').trim() || 'image'
  return `${base}-watermarked.${WATERMARK_FORMATS[format]}`
}
