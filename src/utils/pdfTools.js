import { PDFDocument, degrees } from 'pdf-lib'

export function parsePageSelection(value, total) {
  const pages = new Set()
  for (const token of String(value || '').split(',')) {
    const part = token.trim()
    if (!part) continue
    const [start, end] = part.split('-').map(Number)
    if (!Number.isInteger(start) || start < 1 || start > total) continue
    const last = Number.isInteger(end) ? Math.min(total, Math.max(start, end)) : start
    for (let page = start; page <= last; page++) pages.add(page - 1)
  }
  return [...pages].sort((a, b) => a - b)
}

export async function loadPdf(file) {
  if (!file || file.type !== 'application/pdf') throw new Error('Choose a PDF file.')
  if (file.size > 100 * 1024 * 1024) throw new Error('PDFs are limited to 100 MB for safe browser processing.')
  try { return await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: false }) }
  catch { throw new Error('This PDF is invalid or encrypted. Unlock it in a trusted PDF reader first.') }
}

export async function exportPages(files, rotate = 0) {
  const output = await PDFDocument.create()
  for (const { doc, indexes } of files) {
    const copied = await output.copyPages(doc, indexes)
    copied.forEach(page => { const added = output.addPage(page); if (rotate) added.setRotation(degrees((page.getRotation().angle + rotate + 360) % 360)) })
  }
  return new Blob([await output.save()], { type: 'application/pdf' })
}

export async function mergePdfs(documents) {
  const files = []
  for (const doc of documents) files.push({ doc, indexes: doc.getPageIndices() })
  return exportPages(files)
}

export function safePdfName(name = 'pixel-fit-document') { return `${name.replace(/\.pdf$/i, '').replace(/[^a-z0-9._-]+/gi, '-').slice(0, 80) || 'pixel-fit-document'}.pdf` }

export async function pdfToImages(file, onProgress) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), useWorkerFetch: false, isEvalSupported: false }).promise
  const results = []
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1.5 })
    const canvas = document.createElement('canvas'); canvas.width = viewport.width; canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    results.push(blob); onProgress?.(pageNumber, pdf.numPages)
  }
  return results
}
