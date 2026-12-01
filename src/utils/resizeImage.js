// Loads a File into an HTMLImageElement.
export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({ img, url })
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read this image. It may be corrupted or an unsupported format.'))
    }
    img.src = url
  })
}

export const validDimensions = (width, height) => [width, height].every(value => Number.isSafeInteger(value) && value >= 1 && value <= 16384) && width * height <= 268435456

// Resizes an image via <canvas> and returns a blob + object URL in the requested format.
export function resizeToBlob({ img, width, height, mimeType = 'image/png', quality = 0.92 }) {
  return new Promise((resolve, reject) => {
    if (!validDimensions(width, height)) {
      reject(new Error('Enter valid whole-number dimensions from 1 to 16384.'))
      return
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) {
      reject(new Error('Unsupported output format.'))
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      reject(new Error('Canvas is not supported in this browser.'))
      return
    }
    // Fill white behind transparent images when exporting to JPG (no alpha channel).
    if (mimeType === 'image/jpeg') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight)
    const drawWidth = img.naturalWidth * scale
    const drawHeight = img.naturalHeight * scale
    ctx.drawImage(img, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Resize failed while encoding the output image.'))
          return
        }
        if (blob.type !== mimeType) {
          reject(new Error('This browser cannot export the selected format.'))
          return
        }
        resolve({ blob, url: URL.createObjectURL(blob) })
      },
      mimeType,
      quality
    )
  })
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
