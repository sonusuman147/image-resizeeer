import { processBatchImage } from './batchImages.js'
import { initialCrop, renderCrop } from './cropImage.js'
import { encodeCanvas } from './passportPhoto.js'
import { loadImage } from './resizeImage.js'
import { initialWatermark, renderWatermark } from './watermarkImage.js'

export const stepFields = {
  Resize: { Width: '1200', Height: '800' },
  Crop: { Ratio: '1' },
  Compress: { 'Target KB': '200' },
  Convert: { Format: 'image/jpeg' },
  Watermark: { Text: 'PixelFit Studio' },
}

export async function runWorkflow(file, steps, signal, progress = () => {}) {
  let result = file
  for (const [index, step] of steps.entries()) {
    signal.throwIfAborted()
    const format = step.Format || (['image/png', 'image/jpeg', 'image/webp'].includes(result.type) ? result.type : 'image/png')
    if (step.kind === 'Crop' || step.kind === 'Watermark') {
      const { img, url } = await loadImage(result)
      try {
        const ratio = Number(step.Ratio)
        if (step.kind === 'Crop' && !(ratio >= 0.05 && ratio <= 20)) throw new Error('Crop ratio must be between 0.05 and 20.')
        const canvas = step.kind === 'Crop'
          ? renderCrop({ image: img, crop: initialCrop(img.naturalWidth, img.naturalHeight, ratio), zoom: 1, pan: { x: 0, y: 0 }, mimeType: format })
          : renderWatermark(img, { ...initialWatermark, text: step.Text, format })
        try { result = await encodeCanvas(canvas, format, 0.92) }
        finally { canvas.width = canvas.height = 0 }
      } finally { URL.revokeObjectURL(url) }
    } else {
      const targetKb = step['Target KB'] || ''
      const output = await processBatchImage(new File([result], file.name, { type: result.type }), {
        width: step.Width || '', height: step.Height || '', format: targetKb && format === 'image/png' ? 'image/jpeg' : format,
        targetKb, quality: '90', prefix: '', suffix: '',
      }, {})
      if (targetKb && output.blob.size > Number(targetKb) * 1024) throw new Error('The requested size could not be reached.')
      result = output.blob
    }
    signal.throwIfAborted()
    progress(index + 1)
  }
  return result
}
