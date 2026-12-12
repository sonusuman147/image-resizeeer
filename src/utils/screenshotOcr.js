export const ocrLanguages = { eng: 'English', hin: 'Hindi', ori: 'Odia' }

export async function createLocalOcrWorker(language, onProgress) {
  const { createWorker } = await import('tesseract.js')
  return createWorker(language, 1, {
    workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', gzip: true,
    logger: event => onProgress?.(`${event.status}${event.progress ? ` ${Math.round(event.progress * 100)}%` : ''}`),
  })
}

export function extractOcrLines(data) {
  return (data.blocks || []).flatMap(block => (block.paragraphs || []).flatMap(paragraph => paragraph.lines || []))
    .filter(line => line.text?.trim() && line.bbox)
    .map((line, index) => ({ id: index + 1, text: line.text.trim(), confidence: Math.round(line.confidence || 0), bbox: line.bbox,
      words: (line.words || []).map(word => ({ text: word.text, confidence: Math.round(word.confidence || 0), bbox: word.bbox })) }))
}

const sensitivePatterns = [
  ['Email address', /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i],
  ['Phone number', /(?:\+?\d[\d\s().-]{8,}\d)/],
  ['Card-like number', /(?:\d[\s-]*?){13,19}/],
  ['IP address', /\b(?:\d{1,3}\.){3}\d{1,3}\b/],
]

export function findSensitiveLines(lines) {
  return lines.flatMap(line => sensitivePatterns.filter(([, pattern]) => pattern.test(line.text)).map(([kind]) => ({ ...line, kind })))
}

const hex = value => Math.max(0, Math.min(255, value)).toString(16).padStart(2, '0')
export function sampleScreenshotColor(image, x, y) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, Math.max(0, Math.min(image.naturalWidth - 1, Math.round(x))), Math.max(0, Math.min(image.naturalHeight - 1, Math.round(y))), 1, 1, 0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return `#${hex(r)}${hex(g)}${hex(b)}`
}

export function suggestScreenshotText(image, line) {
  const { x0, y0, x1, y1 } = line.bbox
  const background = sampleScreenshotColor(image, x0 + 2, y0 - 3)
  const bg = [1, 3, 5].map(index => parseInt(background.slice(index, index + 2), 16))
  let best = '#111827', difference = -1
  for (let row = 0; row < 5; row++) for (let col = 0; col < 12; col++) {
    const color = sampleScreenshotColor(image, x0 + (x1 - x0) * (col + .5) / 12, y0 + (y1 - y0) * (row + .5) / 5)
    const rgb = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16))
    const distance = rgb.reduce((sum, value, index) => sum + Math.abs(value - bg[index]), 0)
    if (distance > difference) { difference = distance; best = color }
  }
  return { text: line.text, fontFamily: 'Arial', fontSize: Math.max(8, Math.round((y1 - y0) * .9)), color: best,
    letterSpacing: 0, align: 'left', rotation: 0, x: Math.round(x0), y: Math.round(y0),
    width: Math.max(20, Math.round(x1 - x0)), background }
}
