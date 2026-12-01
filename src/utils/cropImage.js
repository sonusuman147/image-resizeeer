import { validDimensions } from './resizeImage.js'

export const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value))

export function initialCrop(imageWidth, imageHeight, ratio = null) {
  let width = 0.8
  let height = 0.8
  if (ratio) {
    height = width * imageWidth / imageHeight / ratio
    if (height > 0.8) {
      height = 0.8
      width = height * imageHeight * ratio / imageWidth
    }
  }
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height }
}

export function cropDimensions(image, crop, zoom) {
  return {
    width: Math.max(1, Math.round(image.naturalWidth * crop.width / zoom)),
    height: Math.max(1, Math.round(image.naturalHeight * crop.height / zoom)),
  }
}

export function renderCrop({ image, crop, zoom, pan, circular = false, mimeType = 'image/png', previewMax = null }) {
  if (!image || !Number.isFinite(zoom) || zoom < 1 || zoom > 5) throw new Error('Choose a valid crop zoom.')
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(mimeType)) throw new Error('Choose a supported crop format.')
  if (circular && mimeType === 'image/jpeg') throw new Error('Circular crops require PNG or WebP for transparency.')
  const dimensions = cropDimensions(image, crop, zoom)
  if (!validDimensions(dimensions.width, dimensions.height)) throw new Error('The crop dimensions are outside the supported range.')
  const canvas = document.createElement('canvas')
  const previewScale = previewMax ? Math.min(1, previewMax / Math.max(dimensions.width, dimensions.height)) : 1
  canvas.width = Math.max(1, Math.round(dimensions.width * previewScale))
  canvas.height = Math.max(1, Math.round(dimensions.height * previewScale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported in this browser.')
  if (mimeType === 'image/jpeg') {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  if (circular) {
    context.beginPath()
    context.ellipse(canvas.width / 2, canvas.height / 2, canvas.width / 2, canvas.height / 2, 0, 0, Math.PI * 2)
    context.clip()
  }
  const sourceX = ((crop.x - 0.5 - pan.x) / zoom + 0.5) * image.naturalWidth
  const sourceY = ((crop.y - 0.5 - pan.y) / zoom + 0.5) * image.naturalHeight
  const sourceWidth = crop.width * image.naturalWidth / zoom
  const sourceHeight = crop.height * image.naturalHeight / zoom
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height)
  return canvas
}

export async function exportCrop(options) {
  const canvas = renderCrop(options)
  const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Could not encode the crop.')), options.mimeType))
  if (blob.type !== options.mimeType) throw new Error('This browser cannot export the selected format.')
  return blob
}
