import { useEffect, useRef, useState } from 'react'
import { Redo2, RotateCcw, Undo2, ZoomIn, ZoomOut } from 'lucide-react'
import UploadZone from '../components/UploadZone'
import { downloadBlob, loadImage } from '../utils/resizeImage'
import { EDITOR_FORMATS, autoEnhance, editorControls, editorDefaults, editorPresets, exportEditedImage, renderEditedImage } from '../utils/photoEditor'

const initialHistory = { past: [], present: editorDefaults, future: [] }
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export default function PhotoEditorPage() {
  const [image, setImage] = useState(null)
  const [sourceUrl, setSourceUrl] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [history, setHistory] = useState(initialHistory)
  const [compare, setCompare] = useState(50)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [format, setFormat] = useState('image/png')
  const [quality, setQuality] = useState(90)
  const [filename, setFilename] = useState('edited-photo')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [enhanceNote, setEnhanceNote] = useState('')
  const sourceRef = useRef(null), previewRef = useRef(null), mounted = useRef(true), generation = useRef(0), previewGeneration = useRef(0), dragRef = useRef(null)
  const adjustments = history.present

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false; generation.current++; previewGeneration.current++
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  useEffect(() => {
    const request = ++previewGeneration.current
    if (!image) { if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = null; setPreviewUrl(''); return }
    const timer = setTimeout(async () => {
      try {
        const canvas = renderEditedImage(image, adjustments, format, 1000)
        const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Preview encoding failed.')), format, quality / 100))
        if (!mounted.current || request !== previewGeneration.current) return
        const url = URL.createObjectURL(blob)
        if (previewRef.current) URL.revokeObjectURL(previewRef.current)
        previewRef.current = url; setPreviewUrl(url)
      } catch (cause) { if (mounted.current && request === previewGeneration.current) setError(cause.message) }
    }, 120)
    return () => clearTimeout(timer)
  }, [image, adjustments, format, quality])

  async function handleFile(file, uploadError) {
    if (uploadError) { setError(uploadError); return }
    const request = ++generation.current
    try {
      const loaded = await loadImage(file)
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(loaded.url); return }
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      previewRef.current = null; setPreviewUrl('')
      sourceRef.current = loaded.url; setSourceUrl(loaded.url); setImage(loaded.img)
      setHistory(initialHistory); setZoom(1); setPan({ x: 0, y: 0 }); setCompare(50)
      setFilename(`${file.name.replace(/\.[^/.]+$/, '')}-edited`); setError('')
    } catch (cause) { if (mounted.current && request === generation.current) setError(cause.message) }
  }

  function change(next) {
    setHistory(current => {
      const present = { ...current.present, ...next }
      if (Object.keys(present).every(key => present[key] === current.present[key])) return current
      return { past: [...current.past.slice(-49), current.present], present, future: [] }
    })
    setError('')
    setEnhanceNote('')
  }
  function undo() { setHistory(current => current.past.length ? { past: current.past.slice(0, -1), present: current.past.at(-1), future: [current.present, ...current.future] } : current) }
  function redo() { setHistory(current => current.future.length ? { past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) } : current) }
  function enhance() {
    if (!image) return
    try {
      const values = autoEnhance(image)
      change(values)
      setEnhanceNote(`Auto-enhance sampled image brightness and applied brightness ${values.brightness > 0 ? '+' : ''}${values.brightness}%, contrast +8%, saturation +6%, and sharpness +12%. This is basic image processing, not AI.`)
    } catch (cause) { setError(cause.message) }
  }
  function reset() { change(editorDefaults); setZoom(1); setPan({ x: 0, y: 0 }); setCompare(50) }
  function removeImage() { generation.current++; if (sourceRef.current) URL.revokeObjectURL(sourceRef.current); if (previewRef.current) URL.revokeObjectURL(previewRef.current); sourceRef.current = null; previewRef.current = null; setSourceUrl(''); setPreviewUrl(''); setImage(null); setError('') }

  async function download() {
    if (!image || busy) return
    setBusy(true); setError('')
    try {
      const blob = await exportEditedImage(image, adjustments, format, quality / 100)
      if (mounted.current) downloadBlob(blob, `${filename.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '-') || 'edited-photo'}.${EDITOR_FORMATS[format]}`)
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { if (mounted.current) setBusy(false) }
  }

  return <div className="space-y-6">
    <div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">Basic enhancement uses local image processing, not AI. Edits are applied to a preview. Your original image stays intact until you export the finished photo. All processing happens in your browser.</div>
    {!image ? <UploadZone onFile={handleFile} error={error} /> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <div className="studio-card p-4 sm:p-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-lg font-semibold">Editing canvas</h2><p className="text-xs text-slate-500">Drag to pan when zoomed</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setZoom(value => clamp(Number((value - 0.25).toFixed(2)), 0.5, 4))} aria-label="Zoom out" className="rounded-lg border border-slate-200 p-2 dark:border-slate-700"><ZoomOut size={17} /></button><span className="w-12 text-center font-mono text-xs">{Math.round(zoom * 100)}%</span><button type="button" onClick={() => setZoom(value => clamp(Number((value + 0.25).toFixed(2)), 0.5, 4))} aria-label="Zoom in" className="rounded-lg border border-slate-200 p-2 dark:border-slate-700"><ZoomIn size={17} /></button><button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700">Fit view</button></div></div>
          <div className="flex min-h-72 items-center justify-center overflow-hidden rounded-xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-3 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]" onPointerDown={event => { if (zoom <= 1 || event.target instanceof HTMLInputElement) return; event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { x: event.clientX, y: event.clientY, pan } }} onPointerMove={event => { if (!dragRef.current) return; const start = dragRef.current; setPan({ x: start.pan.x + event.clientX - start.x, y: start.pan.y + event.clientY - start.y }) }} onPointerUp={event => { if (dragRef.current) { dragRef.current = null; event.currentTarget.releasePointerCapture(event.pointerId) } }} onPointerCancel={() => { dragRef.current = null }} style={{ touchAction: zoom > 1 ? 'none' : 'auto' }}>
            <div className="relative max-h-[560px] max-w-full" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center' }}><img src={previewUrl || sourceUrl} alt="Edited photo preview" className="block max-h-[560px] max-w-full object-contain" draggable={false} /><img src={sourceUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - compare}% 0 0)` }} draggable={false} /><div className="pointer-events-none absolute inset-y-0 w-px bg-white shadow" style={{ left: `${compare}%` }} /></div>
          </div><label className="mt-4 block text-sm font-medium">Before / after split: {compare}% original<input type="range" min="0" max="100" value={compare} onChange={event => setCompare(Number(event.target.value))} className="mt-3 w-full" /></label><div className="mt-3 flex justify-between text-xs text-slate-500"><span>Before</span><span>After</span></div></div>
        <div className="studio-card flex flex-wrap items-center justify-between gap-2 p-4 text-sm"><span>Original: {image.naturalWidth} × {image.naturalHeight} px</span><button type="button" onClick={removeImage} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">Choose another image</button></div>
      </div>
      <div data-editing-panel className="space-y-5 lg:col-span-2"><div className="studio-card space-y-4 p-5"><div className="flex items-center justify-between gap-2"><h2 className="font-display text-lg font-semibold">Adjustments</h2><div className="flex gap-1"><button type="button" onClick={undo} disabled={!history.past.length} aria-label="Undo" className="rounded-lg p-2 disabled:opacity-30"><Undo2 size={18} /></button><button type="button" onClick={redo} disabled={!history.future.length} aria-label="Redo" className="rounded-lg p-2 disabled:opacity-30"><Redo2 size={18} /></button><button type="button" onClick={reset} aria-label="Reset edits" className="rounded-lg p-2"><RotateCcw size={18} /></button></div></div><button type="button" onClick={enhance} className="studio-button w-full">Auto-enhance</button>{enhanceNote && <p role="status" className="text-xs leading-5 text-slate-600 dark:text-slate-300">{enhanceNote}</p>}<label className="block text-sm font-medium">Preset<select value={Object.entries(editorPresets).find(([, preset]) => editorControls.every(control => preset[control.key] === adjustments[control.key]))?.[0] || 'Custom'} onChange={event => { if (event.target.value !== 'Custom') change(editorPresets[event.target.value]) }} className="studio-input mt-2 w-full"><option value="Custom">Custom</option>{Object.keys(editorPresets).map(name => <option key={name}>{name}</option>)}</select></label>{editorControls.map(control => <label key={control.key} className="block text-sm font-medium">{control.label}<span className="float-right font-mono text-xs text-slate-500">{adjustments[control.key]}{control.unit}</span><input type="range" min={control.min} max={control.max} value={adjustments[control.key]} onChange={event => change({ [control.key]: Number(event.target.value) })} className="mt-3 w-full" /></label>)}</div>
        <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Export</h2><label className="block text-sm font-medium">Format<select value={format} onChange={event => setFormat(event.target.value)} className="studio-input mt-2 w-full"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label><label className="block text-sm font-medium">Quality: {quality}%<input type="range" min="10" max="100" value={quality} disabled={format === 'image/png'} onChange={event => setQuality(Number(event.target.value))} className="mt-3 w-full" /></label><label className="block text-sm font-medium">File name<input value={filename} onChange={event => setFilename(event.target.value)} className="studio-input mt-2 w-full" /></label><button type="button" onClick={download} disabled={busy} className="studio-button w-full disabled:opacity-50">{busy ? 'Exporting…' : 'Download edited image'}</button><p className="text-xs text-slate-500">Export uses the original {image.naturalWidth} × {image.naturalHeight} px resolution. PNG and WebP can preserve transparency; JPG uses white.</p></div>
      </div>
    </div>}
    {error && image && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
