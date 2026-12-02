import { recordExport, rememberSourceFile } from './localHistory.js'
import { MAX_IMAGE_PIXELS, safeFilename, safeImageSource } from './safeFile.js'

// Loads a File into an HTMLImageElement.
export async function loadImage(file) {
  const source = await safeImageSource(file)
  return new Promise((resolve, reject) => {
    rememberSourceFile(file)
    const url = URL.createObjectURL(source)
    const img = new Image()
    img.onload = () => {
      if (!validDimensions(img.naturalWidth, img.naturalHeight)) {
        URL.revokeObjectURL(url)
        reject(new Error('This image is too large to process safely in the browser.'))
      } else resolve({ img, url })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read this image. It may be corrupted or an unsupported format.'))
    }
    img.src = url
  })
}

export const validDimensions = (width, height) => [width, height].every(value => Number.isSafeInteger(value) && value >= 1 && value <= 16384) && width * height <= MAX_IMAGE_PIXELS

// Draws through successively smaller canvases to preserve detail in large reductions.
export function renderResizedCanvas({ img, width, height, mode = 'fit', background = '#ffffff', mimeType = 'image/png' }) {
  if (!validDimensions(width, height)) throw new Error('Enter whole-number dimensions from 1 to 16,384 pixels per side and at most 40 megapixels.')
  if (!['fit', 'fill', 'stretch'].includes(mode)) throw new Error('Unsupported resize mode.')
  if (background !== null && !/^#[0-9a-fA-F]{6}$/.test(background)) throw new Error('Choose a valid background color.')
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) throw new Error('Unsupported output format.')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported in this browser.')

  if (background !== null) {
    context.fillStyle = background
    context.fillRect(0, 0, width, height)
  }

  const sourceWidth = img.naturalWidth
  const sourceHeight = img.naturalHeight
  if (!sourceWidth || !sourceHeight) throw new Error('The image has invalid dimensions.')
  const scale = mode === 'fill'
    ? Math.max(width / sourceWidth, height / sourceHeight)
    : Math.min(width / sourceWidth, height / sourceHeight)
  const drawWidth = mode === 'stretch' ? width : sourceWidth * scale
  const drawHeight = mode === 'stretch' ? height : sourceHeight * scale
  let source = img
  let currentWidth = sourceWidth
  let currentHeight = sourceHeight
  const reduction = Math.min(drawWidth / sourceWidth, drawHeight / sourceHeight)
  while (reduction < 0.5 && currentWidth > drawWidth * 2 && currentHeight > drawHeight * 2) {
    const next = document.createElement('canvas')
    next.width = Math.max(1, Math.floor(currentWidth / 2))
    next.height = Math.max(1, Math.floor(currentHeight / 2))
    const nextContext = next.getContext('2d')
    if (!nextContext) throw new Error('Canvas is not supported in this browser.')
    nextContext.imageSmoothingEnabled = true
    nextContext.imageSmoothingQuality = 'high'
    nextContext.drawImage(source, 0, 0, next.width, next.height)
    if (source instanceof HTMLCanvasElement) { source.width = 0; source.height = 0 }
    source = next
    currentWidth = next.width
    currentHeight = next.height
  }
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
  if (source instanceof HTMLCanvasElement) { source.width = 0; source.height = 0 }
  return canvas
}

export async function resizeToBlob(options) {
  const { mimeType = 'image/png', quality = 0.92 } = options
  const canvas = renderResizedCanvas({ ...options, mimeType })
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(value => value ? resolve(value) : reject(new Error('Resize failed while encoding the output image.')), mimeType, quality)
  })
  if (blob.type !== mimeType) throw new Error('This browser cannot export the selected format.')
  return { blob, url: URL.createObjectURL(blob) }
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function downloadBlob(blob, filename) {
  const safe = safeFilename(filename)
  recordExport(safe, blob)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = safe
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
