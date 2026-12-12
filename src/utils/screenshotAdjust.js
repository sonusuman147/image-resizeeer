import { loadImage } from './resizeImage.js'

export const cropRatios = {
  Freeform: null,
  '1:1': 1,
  '4:3': 4 / 3,
  '3:4': 3 / 4,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
}

export function cropBox(width, height, ratio) {
  if (!ratio) return { x: 0, y: 0, width, height }
  const boxWidth = Math.min(width, Math.round(height * ratio))
  const boxHeight = Math.min(height, Math.round(width / ratio))
  return { x: Math.round((width - boxWidth) / 2), y: Math.round((height - boxHeight) / 2), width: boxWidth, height: boxHeight }
}

export async function transformScreenshot(file, settings, region = null) {
  const { img, url } = await loadImage(file)
  try {
    const source = region || cropBox(img.naturalWidth, img.naturalHeight, settings.ratio)
    const radians = Number(settings.rotation) * Math.PI / 180
    if (!Number.isFinite(radians)) throw new Error('Enter a valid rotation angle.')
    const naturalWidth = Math.abs(source.width * Math.cos(radians)) + Math.abs(source.height * Math.sin(radians))
    const naturalHeight = Math.abs(source.width * Math.sin(radians)) + Math.abs(source.height * Math.cos(radians))
    const width = settings.width === '' ? Math.max(1, Math.round(naturalWidth)) : Number(settings.width)
    const height = settings.height === '' ? Math.max(1, Math.round(naturalHeight)) : Number(settings.height)
    if (![width, height].every(value => Number.isInteger(value) && value > 0 && value <= 16384) || width * height > 40_000_000) throw new Error('Output must be within 16,384 pixels per side and 40 megapixels.')
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.save()
    context.translate(width / 2, height / 2)
    context.scale(settings.flipX ? -1 : 1, settings.flipY ? -1 : 1)
    context.scale(width / naturalWidth, height / naturalHeight)
    context.rotate(radians)
    if (settings.shape !== 'Rectangle') {
      context.beginPath()
      if (settings.shape === 'Circle') context.ellipse(0, 0, source.width / 2, source.height / 2, 0, 0, Math.PI * 2)
      else if (settings.shape === 'Rounded') context.roundRect(-source.width / 2, -source.height / 2, source.width, source.height, Math.min(source.width, source.height) * .14)
      else if (settings.shape === 'Heart') {
        context.moveTo(0, -source.height * .28)
        context.bezierCurveTo(-source.width * .45, -source.height * .65, -source.width * .7, -source.height * .05, 0, source.height * .47)
        context.bezierCurveTo(source.width * .7, -source.height * .05, source.width * .45, -source.height * .65, 0, -source.height * .28)
        context.closePath()
      } else {
        const points = Array.from({ length: 6 }, (_, index) => [source.width / 2 * Math.cos(Math.PI / 3 * index), source.height / 2 * Math.sin(Math.PI / 3 * index)])
        points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y))
        context.closePath()
      }
      context.clip()
    }
    context.drawImage(img, source.x, source.y, source.width, source.height, -source.width / 2, -source.height / 2, source.width, source.height)
    context.restore()
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    canvas.width = canvas.height = 0
    if (!blob) throw new Error('Could not encode the transformed screenshot.')
    return new File([blob], 'screenshot-adjusted.png', { type: 'image/png' })
  } finally { URL.revokeObjectURL(url) }
}
