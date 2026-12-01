import { useEffect, useRef, useState } from 'react'
import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, Undo2, Redo2 } from 'lucide-react'
import UploadZone from '../components/UploadZone'
import { downloadBlob, loadImage } from '../utils/resizeImage'
import { exportRotatedImage, initialTransform, renderRotatedCanvas, rotatedDimensions } from '../utils/rotateImage'

const initialHistory = { past: [], present: initialTransform, future: [] }
const formats = [
  { mime: 'image/png', label: 'PNG', extension: 'png' },
  { mime: 'image/webp', label: 'WebP', extension: 'webp' },
  { mime: 'image/jpeg', label: 'JPG', extension: 'jpg' },
]

export default function RotatePage() {
  const [image, setImage] = useState(null)
  const [imageUrl, setImageUrl] = useState(null)
  const [history, setHistory] = useState(initialHistory)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [format, setFormat] = useState(formats[0])
  const [filename, setFilename] = useState('rotated-image')
  const [rotationText, setRotationText] = useState('0')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sourceRef = useRef(null)
  const previewRef = useRef(null)
  const generation = useRef(0)
  const mounted = useRef(true)
  const transform = history.present
  const angle = transform.rotation + transform.straightening
  useEffect(() => setRotationText(String(transform.rotation)), [transform.rotation])
  let dimensions = null
  try { if (image) dimensions = rotatedDimensions(image.naturalWidth, image.naturalHeight, angle) } catch { /* The validation message appears below. */ }

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      generation.current++
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  useEffect(() => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = null
    setPreviewUrl(null)
    if (!image || !dimensions) return
    let cancelled = false
    const timer = setTimeout(() => {
      try {
        const canvas = renderRotatedCanvas({ image, transform, format: format.mime, previewMax: 900 })
        canvas.toBlob(blob => {
          if (!blob || cancelled) return
          const url = URL.createObjectURL(blob)
          if (previewRef.current) URL.revokeObjectURL(previewRef.current)
          previewRef.current = url
          setPreviewUrl(url)
        }, format.mime, 0.92)
      } catch (cause) {
        if (!cancelled) setError(cause.message)
      }
    }, 150)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [image, transform, format, dimensions?.width, dimensions?.height])

  function change(changes) {
    setHistory(current => {
      const next = { ...current.present, ...changes }
      if (Object.keys(next).every(key => next[key] === current.present[key])) return current
      return { past: [...current.past.slice(-49), current.present], present: next, future: [] }
    })
    setError('')
  }

  function undo() {
    setHistory(current => current.past.length ? {
      past: current.past.slice(0, -1), present: current.past.at(-1), future: [current.present, ...current.future],
    } : current)
  }

  function redo() {
    setHistory(current => current.future.length ? {
      past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1),
    } : current)
  }

  async function handleFile(file, uploadError) {
    if (uploadError) { setError(uploadError); return }
    const request = ++generation.current
    try {
      const loaded = await loadImage(file)
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(loaded.url); return }
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      sourceRef.current = loaded.url
      setImage(loaded.img)
      setImageUrl(loaded.url)
      setFilename(file.name.replace(/\.[^/.]+$/, '') + '-rotated')
      setHistory(initialHistory)
      setRotationText('0')
      setError('')
    } catch (cause) {
      if (mounted.current && request === generation.current) setError(cause.message)
    }
  }

  function turn(delta) {
    const next = ((transform.rotation + delta + 180) % 360 + 360) % 360 - 180
    change({ rotation: next })
  }

  function removeImage() {
    generation.current++
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
    sourceRef.current = null
    setImage(null)
    setImageUrl(null)
    setHistory(initialHistory)
  }

  async function download() {
    if (!image || !dimensions) return
    setBusy(true)
    setError('')
    try {
      const blob = await exportRotatedImage({ image, transform, format: format.mime })
      if (mounted.current) downloadBlob(blob, `${filename.trim() || 'rotated-image'}.${format.extension}`)
    } catch (cause) {
      if (mounted.current) setError(cause.message)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  return <div className="space-y-6">
    {!image ? <UploadZone onFile={handleFile} error={error} /> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <div className="studio-card p-5"><div className="flex min-h-72 items-center justify-center overflow-hidden rounded-xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-4 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]">{previewUrl ? <img src={previewUrl} alt="Live rotated image preview" className="max-h-[34rem] max-w-full object-contain" /> : <p className="text-sm text-slate-500">Preparing preview…</p>}</div></div>
        <div className="studio-card flex flex-wrap justify-between gap-3 p-4 text-sm"><span>Original <strong className="font-mono">{image.naturalWidth} × {image.naturalHeight} px</strong></span><span>Output <strong className="font-mono">{dimensions ? `${dimensions.width} × ${dimensions.height} px` : 'Exceeds canvas limit'}</strong></span></div>
        <button type="button" onClick={removeImage} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Choose a different image</button>
      </div>
      <div data-editing-panel className="studio-card space-y-5 p-5 lg:col-span-2">
        <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Rotate & flip</h2><button type="button" onClick={() => change(initialTransform)} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Reset</button></div>
        <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => turn(-90)} className="studio-input flex items-center justify-center gap-2"><RotateCcw size={17} /> Left 90°</button><button type="button" onClick={() => turn(90)} className="studio-input flex items-center justify-center gap-2"><RotateCw size={17} /> Right 90°</button></div>
        <label className="block text-sm font-medium">Custom rotation angle (°)<input type="number" min="-360" max="360" step="0.1" value={rotationText} onChange={event => { const value = event.target.value; setRotationText(value); const next = Number(value); if (value !== '' && value !== '-' && Number.isFinite(next) && Math.abs(next) <= 360) change({ rotation: next }) }} onBlur={() => setRotationText(String(transform.rotation))} className="studio-input mt-2 w-full" /></label>
        <label className="block text-sm font-medium">Straighten <span className="float-right font-mono">{transform.straightening}°</span><input type="range" min="-45" max="45" step="0.1" value={transform.straightening} onChange={event => change({ straightening: Number(event.target.value) })} className="mt-3 w-full" /></label>
        <div className="grid grid-cols-2 gap-2"><button type="button" aria-pressed={transform.flipHorizontal} onClick={() => change({ flipHorizontal: !transform.flipHorizontal })} className={`studio-input flex items-center justify-center gap-2 ${transform.flipHorizontal ? 'border-indigo-600 text-indigo-600' : ''}`}><FlipHorizontal2 size={17} /> Flip H</button><button type="button" aria-pressed={transform.flipVertical} onClick={() => change({ flipVertical: !transform.flipVertical })} className={`studio-input flex items-center justify-center gap-2 ${transform.flipVertical ? 'border-indigo-600 text-indigo-600' : ''}`}><FlipVertical2 size={17} /> Flip V</button></div>
        <div className="grid grid-cols-2 gap-2"><button type="button" onClick={undo} disabled={!history.past.length} className="studio-input flex items-center justify-center gap-2 disabled:opacity-40"><Undo2 size={17} /> Undo</button><button type="button" onClick={redo} disabled={!history.future.length} className="studio-input flex items-center justify-center gap-2 disabled:opacity-40"><Redo2 size={17} /> Redo</button></div>
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={transform.transparentBackground} disabled={format.mime === 'image/jpeg'} onChange={event => change({ transparentBackground: event.target.checked })} /> Transparent canvas</label>
        <label className="flex items-center justify-between gap-3 text-sm font-medium">Canvas background<input type="color" value={transform.background} onChange={event => change({ background: event.target.value })} disabled={transform.transparentBackground && format.mime !== 'image/jpeg'} className="h-10 w-14 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-1 disabled:opacity-50 dark:border-slate-700" /></label>
        <label className="block text-sm font-medium">Export format<select value={format.mime} onChange={event => setFormat(formats.find(item => item.mime === event.target.value))} className="studio-input mt-2 w-full">{formats.map(item => <option key={item.mime} value={item.mime}>{item.label}</option>)}</select></label>
        {format.mime === 'image/jpeg' && <p className="text-xs text-slate-500 dark:text-slate-400">JPG uses the selected background color because it cannot preserve transparency.</p>}
        <label className="block text-sm font-medium">File name<input value={filename} onChange={event => setFilename(event.target.value)} className="studio-input mt-2 w-full" /></label>
        <button type="button" onClick={download} disabled={busy || !dimensions} className="studio-button w-full disabled:opacity-50">{busy ? 'Preparing…' : 'Download image'}</button>
      </div>
    </div>}
    {error && image && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
