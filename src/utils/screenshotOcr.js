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
