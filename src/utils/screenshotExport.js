import { rasterizeEditor, applyRedactions } from './screenshotRedaction'
import { renderScreenshotEffects, hasEffects } from './screenshotEffects'
import { renderBeautified } from './screenshotBeautify'
import { renderBackground } from './backgroundImage'

export function renderScreenshotExport({ canvas, image, mask, maskOptions, effects, effectRegion, redactionZones, beautify, backgroundImage, settings, region }) {
  const base = canvas.getObjects().find(object => object.layerRole === 'background')
  const cutout = canvas.getObjects().find(object => object.layerRole === 'cutout')
  const visible = { base: base?.visible, cutout: cutout?.visible }
  let flattened, effected, redacted, selectedSource, composed, result
  try {
    if (settings.transparent && mask) {
      flattened = renderBackground(image, mask, { mode: 'transparent', color: '#ffffff', format: 'image/png', ...maskOptions })
      if (base) base.visible = false
      if (cutout) cutout.visible = false
      const overlay = rasterizeEditor(canvas, image.naturalWidth, image.naturalHeight)
      flattened.getContext('2d').drawImage(overlay, 0, 0); overlay.width = overlay.height = 0
    } else {
      if (settings.transparent && base) base.visible = false
      flattened = rasterizeEditor(canvas, image.naturalWidth, image.naturalHeight)
    }
    effected = hasEffects(effects) ? renderScreenshotEffects(flattened, effects, effectRegion) : flattened
    redacted = applyRedactions(effected, redactionZones, settings.privacySafe)
    selectedSource = redacted
    if (settings.region && region?.width > 0 && region?.height > 0) {
      const selected = document.createElement('canvas')
      const ratioX = redacted.width / image.naturalWidth, ratioY = redacted.height / image.naturalHeight
      const x = Math.max(0, Math.floor(region.x * ratioX)), y = Math.max(0, Math.floor(region.y * ratioY))
      selected.width = Math.max(1, Math.min(redacted.width - x, Math.round(region.width * ratioX)))
      selected.height = Math.max(1, Math.min(redacted.height - y, Math.round(region.height * ratioY)))
      selected.getContext('2d').drawImage(redacted, x, y, selected.width, selected.height, 0, 0, selected.width, selected.height)
      selectedSource = selected
    }
    composed = settings.beautify ? renderBeautified(selectedSource, beautify, backgroundImage) : selectedSource
    let output = composed
    if (settings.scale !== 1) {
      const scaled = document.createElement('canvas')
      scaled.width = Math.max(1, Math.round(output.width * settings.scale)); scaled.height = Math.max(1, Math.round(output.height * settings.scale))
      if (scaled.width * scaled.height > 40_000_000) throw new Error('Export resolution exceeds the 40 megapixel limit.')
      scaled.getContext('2d').drawImage(output, 0, 0, scaled.width, scaled.height)
      if (output !== composed) output.width = output.height = 0
      output = scaled
    }
    if (output.width * output.height > 40_000_000) throw new Error('Export exceeds the 40 megapixel limit.')
    if (settings.format === 'jpeg' || settings.format === 'pdf') {
      const opaque = document.createElement('canvas'); opaque.width = output.width; opaque.height = output.height
      const ctx = opaque.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, opaque.width, opaque.height); ctx.drawImage(output, 0, 0)
      if (output !== composed) output.width = output.height = 0
      output = opaque
    }
    result = output
    return result
  } finally {
    if (base) base.visible = visible.base
    if (cutout) cutout.visible = visible.cutout
    canvas.requestRenderAll()
    for (const item of new Set([flattened, effected, redacted, selectedSource, composed])) if (item && item !== result) item.width = item.height = 0
  }
}

export async function encodeScreenshotExport(canvas, settings) {
  if (settings.format === 'pdf') {
    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({ orientation: canvas.width >= canvas.height ? 'landscape' : 'portrait', unit: 'px', format: [canvas.width, canvas.height], hotfixes: ['px_scaling'] })
    pdf.addImage(canvas.toDataURL('image/jpeg', settings.quality / 100), 'JPEG', 0, 0, canvas.width, canvas.height)
    return pdf.output('blob')
  }
  const type = `image/${settings.format}`
  const blob = await new Promise(resolve => canvas.toBlob(resolve, type, settings.quality / 100))
  if (!blob || blob.type !== type) throw new Error(`${settings.format.toUpperCase()} export is unsupported in this browser.`)
  return blob
}
