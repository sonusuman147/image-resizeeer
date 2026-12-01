import { validDimensions } from './resizeImage.js'

export const initialTransform = {
  rotation: 0,
  straightening: 0,
  flipHorizontal: false,
  flipVertical: false,
  transparentBackground: true,
  background: '#ffffff',
}

export function rotatedDimensions(width, height, degrees) {
  if (!Number.isFinite(degrees) || !validDimensions(width, height)) throw new Error('Invalid rotation or image dimensions.')
  const radians = degrees * Math.PI / 180
  const cosine = Math.abs(Math.cos(radians))
  const sine = Math.abs(Math.sin(radians))
  const outputWidth = Math.ceil(width * cosine + height * sine - 1e-9)
  const outputHeight = Math.ceil(width * sine + height * cosine - 1e-9)
  if (!validDimensions(outputWidth, outputHeight)) throw new Error('The rotated image exceeds the supported canvas size.')
  return { width: outputWidth, height: outputHeight }
}

export function renderRotatedCanvas({ image, transform, format = 'image/png', previewMax = null }) {
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(format)) throw new Error('Choose a supported output format.')
  if (!/^#[0-9a-fA-F]{6}$/.test(transform.background)) throw new Error('Choose a valid background color.')
  const angle = transform.rotation + transform.straightening
  const dimensions = rotatedDimensions(image.naturalWidth, image.naturalHeight, angle)
  const scale = previewMax ? Math.min(1, previewMax / Math.max(dimensions.width, dimensions.height)) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(dimensions.width * scale))
  canvas.height = Math.max(1, Math.round(dimensions.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported in this browser.')
  if (!transform.transparentBackground || format === 'image/jpeg') {
    context.fillStyle = transform.background
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.translate(canvas.width / 2, canvas.height / 2)
  context.rotate(angle * Math.PI / 180)
  context.scale(scale * (transform.flipHorizontal ? -1 : 1), scale * (transform.flipVertical ? -1 : 1))
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2)
  return canvas
}

export async function exportRotatedImage(options) {
  const canvas = renderRotatedCanvas(options)
  const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Could not encode the rotated image.')), options.format, 0.92))
  if (blob.type !== options.format) throw new Error('This browser cannot export the selected format.')
  return blob
}
