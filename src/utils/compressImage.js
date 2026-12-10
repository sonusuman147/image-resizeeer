import { renderResizedCanvas, validDimensions } from './resizeImage.js'

export const OUTPUT_FORMATS = [
  { label: 'JPG', mime: 'image/jpeg', extension: 'jpg' },
  { label: 'PNG', mime: 'image/png', extension: 'png' },
  { label: 'WebP', mime: 'image/webp', extension: 'webp' },
]

function encode(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image encoding failed.')), mime, quality)
  }).then(blob => {
    if (blob.type !== mime) throw new Error('This browser cannot export the selected format.')
    return blob
  })
}

export async function compressImage({ img, mime, quality = 0.85, targetBytes, minQuality = 0.4, maxQuality = 1, reduceDimensions = false, minScale = 0.5 }) {
  if (!OUTPUT_FORMATS.some(format => format.mime === mime)) throw new Error('Choose a supported output format.')
  if (!validDimensions(img.naturalWidth, img.naturalHeight)) throw new Error('The source image is too large for browser processing.')
  if (!Number.isFinite(quality) || quality < 0.01 || quality > 1) throw new Error('Choose a quality between 1% and 100%.')
  if (targetBytes !== undefined && (!Number.isFinite(targetBytes) || targetBytes < 1)) throw new Error('Enter a target size above zero.')
  if (targetBytes !== undefined && (!Number.isFinite(minQuality) || minQuality < 0.01 || minQuality > 1)) throw new Error('Choose a valid minimum quality.')
  if (targetBytes !== undefined && (!Number.isFinite(maxQuality) || maxQuality < minQuality || maxQuality > 1)) throw new Error('Choose a valid maximum quality.')
  if (reduceDimensions && (!Number.isFinite(minScale) || minScale < 0.1 || minScale > 1)) throw new Error('Choose a minimum dimension percentage from 10% to 100%.')

  const width = img.naturalWidth
  const height = img.naturalHeight
  const scales = [1]
  if (targetBytes !== undefined && reduceDimensions) {
    let scale = 1
    while (scale * 0.85 > minScale) {
      scale *= 0.85
      scales.push(scale)
    }
    if (scales.at(-1) !== minScale) scales.push(minScale)
  }

  let smallest = null
  for (const scale of scales) {
    const outputWidth = Math.max(1, Math.round(width * scale))
    const outputHeight = Math.max(1, Math.round(height * scale))
    const canvas = renderResizedCanvas({
      img, width: outputWidth, height: outputHeight, mode: 'stretch',
      background: mime === 'image/jpeg' ? '#ffffff' : null, mimeType: mime,
    })
    if (targetBytes === undefined) {
      return { blob: await encode(canvas, mime, quality), width: outputWidth, height: outputHeight, achieved: true }
    }

    if (mime === 'image/png') {
      const blob = await encode(canvas, mime)
      if (!smallest || blob.size < smallest.blob.size) smallest = { blob, width: outputWidth, height: outputHeight }
      if (blob.size <= targetBytes) return { blob, width: outputWidth, height: outputHeight, achieved: true }
      continue
    }

    const highest = await encode(canvas, mime, maxQuality)
    if (highest.size <= targetBytes) return { blob: highest, width: outputWidth, height: outputHeight, achieved: true }
    const lowest = await encode(canvas, mime, minQuality)
    if (!smallest || lowest.size < smallest.blob.size) smallest = { blob: lowest, width: outputWidth, height: outputHeight }
    if (lowest.size > targetBytes) continue

    let best = lowest
    let low = minQuality
    let high = maxQuality
    for (let attempt = 0; attempt < 9; attempt++) {
      const middle = (low + high) / 2
      const candidate = await encode(canvas, mime, middle)
      if (candidate.size <= targetBytes) {
        best = candidate
        low = middle
      } else {
        high = middle
      }
    }
    return { blob: best, width: outputWidth, height: outputHeight, achieved: true }
  }
  return { ...smallest, achieved: false }
}
