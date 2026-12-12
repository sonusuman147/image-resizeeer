import { findSensitiveLines } from './screenshotOcr'
import { renderScreenshotEffects, effectDefaults } from './screenshotEffects'
import { renderBeautified, beautifyPresets, beautifyDefaults } from './screenshotBeautify'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function analyzeScreenshotPixels({ data, width, height }, lines = []) {
  if (!data || width < 1 || height < 1 || data.length < width * height * 4) throw new Error('Screenshot analysis needs decoded pixels.')
  const step = Math.max(1, Math.floor(Math.sqrt(width * height / 16000)))
  let count = 0, sum = 0, sum2 = 0, red = 0, green = 0, blue = 0
  for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) {
    const i = (y * width + x) * 4
    if (data[i + 3] < 16) continue
    const luma = data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722
    count++; sum += luma; sum2 += luma * luma; red += data[i]; green += data[i + 1]; blue += data[i + 2]
  }
  if (!count) return []
  const average = sum / count, contrast = Math.sqrt(Math.max(0, sum2 / count - average ** 2))
  const bright = clamp(Math.round((126 - average) / 4), -22, 22)
  const contrastChange = clamp(Math.round((54 - contrast) / 4), -12, 14)
  const suggestions = []
  if (Math.abs(bright) >= 4 || Math.abs(contrastChange) >= 4) suggestions.push({ id: 'enhance', type: 'effects', title: 'Balance brightness and contrast', reason: `Sampled brightness ${Math.round(average)}/255 and contrast ${Math.round(contrast)}. Review the preview before applying.`, values: { brightness: bright, contrast: contrastChange } })

  const corner = [data[0], data[1], data[2]]
  const differs = (x, y) => { const i = (y * width + x) * 4; return Math.abs(data[i] - corner[0]) + Math.abs(data[i + 1] - corner[1]) + Math.abs(data[i + 2] - corner[2]) > 64 }
  const rowContent = y => { let hits = 0; for (let x = 0; x < width; x += step) if (differs(x, y)) hits++; return hits > width / step * .08 }
  const colContent = x => { let hits = 0; for (let y = 0; y < height; y += step) if (differs(x, y)) hits++; return hits > height / step * .08 }
  let top = 0, bottom = height - 1, left = 0, right = width - 1
  while (top < height * .25 && !rowContent(top)) top++
  while (bottom > height * .75 && !rowContent(bottom)) bottom--
  while (left < width * .25 && !colContent(left)) left++
  while (right > width * .75 && !colContent(right)) right--
  const hasContent = rowContent(top) && colContent(left)
  if (hasContent && right - left > width * .45 && bottom - top > height * .45 && (left + top + width - right + height - bottom) > Math.min(width, height) * .06) {
    suggestions.push({ id: 'crop', type: 'crop', title: 'Trim uniform outer margins', reason: 'A mostly uniform border surrounds the main content. This is an approximate crop.', region: { x: Math.max(0, left - 2), y: Math.max(0, top - 2), width: Math.min(width, right + 3) - Math.max(0, left - 2), height: Math.min(height, bottom + 3) - Math.max(0, top - 2) } })
  }
  const visualWidth = right - left + 1, visualHeight = bottom - top + 1
  const visualArea = visualWidth * visualHeight / (width * height)
  if (hasContent && visualArea > .025 && visualArea < .65 && visualWidth > 12 && visualHeight > 12) suggestions.push({ id: 'visual', type: 'visual', title: 'Focus a high-contrast visual block', reason: 'A rectangular region differs from the outer background. It may be a card, button group, or image; inspect it before cropping.', region: { x: left, y: top, width: visualWidth, height: visualHeight } })
  const rawRatio = width / height
  const preset = rawRatio > 1.35 ? 'Presentation slide' : rawRatio < .8 ? 'Story portrait' : 'Social square'
  suggestions.push({ id: 'layout', type: 'layout', title: `Try ${preset.toLowerCase()}`, reason: `The screenshot is ${width} × ${height} pixels. This layout gives it a shareable frame.`, preset })
  const channel = [red / count, green / count, blue / count]
  suggestions.push({ id: 'background', type: 'background', title: 'Try a contrasting background', reason: 'A light or dark presentation background can separate the screenshot from the page.', color: channel.reduce((a, b) => a + b, 0) / 3 > 145 ? '#0f172a' : '#e0e7ff' })
  if (lines.length) suggestions.push({ id: 'text', type: 'text', title: `Review ${lines.length} detected text ${lines.length === 1 ? 'line' : 'lines'}`, reason: 'OCR text is approximate. Review it in the OCR panel before copying or replacing it.' })
  for (const [index, item] of findSensitiveLines(lines).slice(0, 12).entries()) suggestions.push({ id: `private-${index}`, type: 'redaction', title: 'Review possible private text', reason: `OCR found a possible ${item.kind.toLowerCase()}. Solid redaction is recommended.`, region: { x: Math.max(0, item.bbox.x0 - 3), y: Math.max(0, item.bbox.y0 - 3), width: Math.max(1, item.bbox.x1 - item.bbox.x0 + 6), height: Math.max(1, item.bbox.y1 - item.bbox.y0 + 6) } })
  return suggestions
}

export function analyzeScreenshotImage(image, lines = []) {
  const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas analysis is unavailable in this browser.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const suggestions = analyzeScreenshotPixels(context.getImageData(0, 0, canvas.width, canvas.height), lines.map(line => ({ ...line, bbox: { x0: line.bbox.x0 * scale, y0: line.bbox.y0 * scale, x1: line.bbox.x1 * scale, y1: line.bbox.y1 * scale } })))
  for (const item of suggestions) if (item.region) item.region = Object.fromEntries(Object.entries(item.region).map(([key, value]) => [key, value / scale]))
  canvas.width = canvas.height = 0
  return suggestions
}

export function renderAssistantPreview(image, suggestion, lines = [], current = {}) {
  const scale = Math.min(1, 620 / Math.max(image.naturalWidth, image.naturalHeight))
  const source = document.createElement('canvas'); source.width = Math.max(1, Math.round(image.naturalWidth * scale)); source.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const ctx = source.getContext('2d'); ctx.drawImage(image, 0, 0, source.width, source.height)
  let output = source
  if (suggestion.type === 'effects') output = renderScreenshotEffects(source, { ...effectDefaults, ...current.effects, ...suggestion.values })
  else if (suggestion.type === 'layout') output = renderBeautified(source, beautifyPresets[suggestion.preset], null, 800)
  else if (suggestion.type === 'background') output = renderBeautified(source, { ...beautifyDefaults, color: suggestion.color }, null, 800)
  else if (suggestion.region && (suggestion.type === 'crop' || suggestion.type === 'visual')) {
    const { x, y, width, height } = suggestion.region
    const cropped = document.createElement('canvas'); cropped.width = Math.max(1, Math.round(width * scale)); cropped.height = Math.max(1, Math.round(height * scale))
    cropped.getContext('2d').drawImage(source, x * scale, y * scale, width * scale, height * scale, 0, 0, cropped.width, cropped.height)
    output = cropped
  } else if (suggestion.region && suggestion.type === 'redaction') {
    const { x, y, width, height } = suggestion.region
    ctx.fillStyle = '#111827'; ctx.fillRect(x * scale, y * scale, width * scale, height * scale)
  } else if (suggestion.type === 'text') {
    ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2
    for (const line of lines) ctx.strokeRect(line.bbox.x0 * scale, line.bbox.y0 * scale, (line.bbox.x1 - line.bbox.x0) * scale, (line.bbox.y1 - line.bbox.y0) * scale)
  }
  if (output !== source) source.width = source.height = 0
  return output
}
