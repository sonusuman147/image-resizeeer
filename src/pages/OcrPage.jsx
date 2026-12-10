import { useEffect, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import { downloadBlob, loadImage } from '../utils/resizeImage'

const languages = { eng: 'English', hin: 'Hindi', ori: 'Odia' }

export default function OcrPage() {
  const [image, setImage] = useState(null)
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  const [language, setLanguage] = useState('eng')
  const [rotation, setRotation] = useState(0)
  const [grayscale, setGrayscale] = useState(false)
  const [contrast, setContrast] = useState(false)
  const [progress, setProgress] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const source = useRef(null)
  const worker = useRef(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; if (source.current) URL.revokeObjectURL(source.current); worker.current?.terminate() }
  }, [])

  async function handleFile(file, uploadError) {
    if (uploadError) { setError(uploadError); return }
    try {
      const loaded = await loadImage(file)
      if (!mounted.current) { URL.revokeObjectURL(loaded.url); return }
      if (source.current) URL.revokeObjectURL(source.current)
      source.current = loaded.url
      setImage(loaded.img); setUrl(loaded.url); setText(''); setError('')
    } catch (cause) { setError(cause.message) }
  }

  function preparedCanvas() {
    const quarterTurn = rotation % 180 !== 0
    const canvas = document.createElement('canvas')
    canvas.width = quarterTurn ? image.naturalHeight : image.naturalWidth
    canvas.height = quarterTurn ? image.naturalWidth : image.naturalHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image processing is unavailable in this browser.')
    context.translate(canvas.width / 2, canvas.height / 2)
    context.rotate(rotation * Math.PI / 180)
    context.filter = `${grayscale ? 'grayscale(100%)' : ''} ${contrast ? 'contrast(160%)' : ''}`.trim() || 'none'
    context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2)
    return canvas
  }

  async function recognize() {
    if (!image || busy) return
    setBusy(true); setError(''); setProgress('Loading OCR engine and language data…')
    try {
      const { createWorker } = await import('tesseract.js')
      const instance = await createWorker(language, 1, {
        workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', gzip: true,
        logger: event => { if (mounted.current) setProgress(`${event.status}${event.progress ? ` ${Math.round(event.progress * 100)}%` : ''}`) },
      })
      worker.current = instance
      const result = await instance.recognize(preparedCanvas())
      if (mounted.current) { setText(result.data.text.trim()); setProgress('Recognition complete') }
    } catch (cause) { if (mounted.current) setError(`OCR could not finish. ${cause.message || cause}`) }
    finally { await worker.current?.terminate(); worker.current = null; if (mounted.current) setBusy(false) }
  }

  async function copyText() {
    try { await navigator.clipboard.writeText(text); setProgress('Copied text') }
    catch { setError('Clipboard access is unavailable. Select and copy the text manually.') }
  }

  async function downloadPdf() {
    try {
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF()
      const lines = pdf.splitTextToSize(text, 175)
      let y = 20
      for (const line of lines) { if (y > 275) { pdf.addPage(); y = 20 } pdf.text(line, 18, y); y += 7 }
      downloadBlob(pdf.output('blob'), 'recognized-text.pdf')
    } catch (cause) { setError(cause.message) }
  }

  return <div className="space-y-6">
    <p className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">Printed text is recognized on your device. Handwriting and low-quality images may produce inaccurate results. English data loads when recognition starts. Hindi and Odia data download only after you select them and start recognition.</p>
    {!image ? <UploadZone onFile={handleFile} error={error} acceptedTypes={['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp']} supportedLabel="PNG, JPG, WebP, GIF, BMP" allowUnrecognizedMime /> : <div className="grid gap-6 lg:grid-cols-2">
      <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Source image</h2><img src={url} alt="Image for text recognition" className="max-h-96 w-full rounded-xl object-contain" /><button type="button" onClick={() => { if (source.current) URL.revokeObjectURL(source.current); source.current = null; setImage(null); setUrl(''); setText('') }} disabled={busy} className="studio-input text-sm">Choose another image</button></div>
      <div data-editing-panel className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Recognition settings</h2><label className="block text-sm font-medium">Language<select value={language} onChange={event => setLanguage(event.target.value)} disabled={busy} className="studio-input mt-2 w-full">{Object.entries(languages).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label><label className="block text-sm font-medium">Rotate image<select value={rotation} onChange={event => setRotation(Number(event.target.value))} disabled={busy} className="studio-input mt-2 w-full">{[0, 90, 180, 270].map(degrees => <option key={degrees} value={degrees}>{degrees}°</option>)}</select></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={grayscale} onChange={event => setGrayscale(event.target.checked)} />Grayscale</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={contrast} onChange={event => setContrast(event.target.checked)} />Increase contrast</label><button type="button" onClick={recognize} disabled={busy} className="studio-button w-full disabled:opacity-50">{busy ? 'Recognizing…' : 'Extract text'}</button>{progress && <p role="status" className="text-sm text-indigo-600 dark:text-indigo-300">{progress}</p>}</div>
    </div>}
    {image && <section className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Recognized text</h2><textarea aria-label="Recognized text" value={text} onChange={event => setText(event.target.value)} rows={12} className="studio-input w-full font-mono text-sm" placeholder="Recognized text will appear here. You can edit it before exporting." /><div className="flex flex-wrap gap-2"><button type="button" onClick={copyText} disabled={!text} className="studio-input text-sm disabled:opacity-50">Copy</button><button type="button" onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'recognized-text.txt')} disabled={!text} className="studio-input text-sm disabled:opacity-50">Download TXT</button><button type="button" onClick={downloadPdf} disabled={!text || language !== 'eng'} className="studio-input text-sm disabled:opacity-50">Download searchable PDF</button></div>{language !== 'eng' && <p className="text-xs text-slate-500">Searchable PDF export currently supports English text. Copy or download TXT for Hindi and Odia.</p>}</section>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
