import { useEffect, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import { downloadBlob, loadImage } from '../utils/resizeImage'
import { BACKGROUND_FORMATS, exportBackground, renderBackground } from '../utils/backgroundImage'

const MAX_SEGMENT_SIDE = 1024

const initialOptions = { mode: 'transparent', color: '#ffffff', format: 'image/png' }

export default function BackgroundRemoverPage() {
  const [image, setImage] = useState(null), [sourceUrl, setSourceUrl] = useState('')
  const [backgroundImage, setBackgroundImage] = useState(null), [backgroundUrl, setBackgroundUrl] = useState('')
  const [mask, setMask] = useState(null), [preview, setPreview] = useState('')
  const [options, setOptions] = useState(initialOptions), [compare, setCompare] = useState(50)
  const [brush, setBrush] = useState('erase')
  const [radius, setRadius] = useState(5)
  const [filename, setFilename] = useState('background-removed'), [busy, setBusy] = useState(false), [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState(null), [error, setError] = useState(''), [warning, setWarning] = useState('')
  const sourceRef = useRef(null), backgroundRef = useRef(null), previewRef = useRef(null), mounted = useRef(true), request = useRef(0), previewRequest = useRef(0), running = useRef(null)
  const compatible = typeof WebAssembly !== 'undefined' && typeof createImageBitmap === 'function' && typeof HTMLCanvasElement !== 'undefined'
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false; request.current++; previewRequest.current++
      running.current?.controller.abort(); running.current?.worker?.terminate(); running.current?.reject?.(new DOMException('Cancelled', 'AbortError'))
      for (const ref of [sourceRef, backgroundRef, previewRef]) if (ref.current) URL.revokeObjectURL(ref.current)
    }
  }, [])

  useEffect(() => {
    const id = ++previewRequest.current
    if (!image || !mask) { if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = null; setPreview(''); return }
    const timer = setTimeout(async () => {
      try {
        const canvas = renderBackground(image, mask, options, backgroundImage, 900)
        const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Preview failed.')), options.format, 0.9))
        if (!mounted.current || id !== previewRequest.current) return
        const url = URL.createObjectURL(blob)
        if (previewRef.current) URL.revokeObjectURL(previewRef.current)
        previewRef.current = url; setPreview(url)
      } catch (cause) { if (mounted.current && id === previewRequest.current) setError(cause.message) }
    }, 120)
    return () => clearTimeout(timer)
  }, [image, mask, options, backgroundImage])

  function paintMask(event) {
    if (event.type === 'pointermove' && !(event.buttons & 1)) return
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId)
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const y = (event.clientY - bounds.top) / bounds.height
    setMask(current => {
      if (!current) return current
      const { width, height } = current
      const values = current.values.slice()
      const cx = x * width, cy = y * height
      const size = Math.min(width, height) * radius / 100
      for (let row = Math.max(0, Math.floor(cy - size)); row < Math.min(height, cy + size); row++) {
        for (let col = Math.max(0, Math.floor(cx - size)); col < Math.min(width, cx + size); col++) {
          if (Math.hypot(col - cx, row - cy) <= size) values[row * width + col] = brush === 'restore' ? 1 : 0
        }
      }
      return { ...current, values }
    })
  }

  function cancel() {
    request.current++
    running.current?.controller.abort()
    running.current?.worker?.terminate()
    running.current?.reject?.(new DOMException('Cancelled', 'AbortError'))
    running.current = null
    setBusy(false); setProgress(null); setWarning('Processing cancelled.')
  }

  async function handleFile(file, uploadError) {
    if (uploadError) { setError(uploadError); return }
    cancel()
    const id = ++request.current
    try {
      const loaded = await loadImage(file)
      if (!mounted.current || id !== request.current) { URL.revokeObjectURL(loaded.url); return }
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      sourceRef.current = loaded.url; setImage(loaded.img); setSourceUrl(loaded.url); setMask(null); setCompare(50)
      setFilename(`${file.name.replace(/\.[^/.]+$/, '')}-background-removed`); setError(''); setWarning('')
    } catch (cause) { if (mounted.current && id === request.current) setError(cause.message) }
  }

  async function loadBackground(file) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp'].includes(file.type) || file.size > 25 * 1024 * 1024) { setError('Choose a background image under 25 MB.'); return }
    try {
      const loaded = await loadImage(file)
      if (!mounted.current) { URL.revokeObjectURL(loaded.url); return }
      if (backgroundRef.current) URL.revokeObjectURL(backgroundRef.current)
      backgroundRef.current = loaded.url; setBackgroundImage(loaded.img); setBackgroundUrl(loaded.url); setError('')
    } catch (cause) { if (mounted.current) setError(cause.message) }
  }

  async function process() {
    if (!image || !compatible || busy) return
    const id = ++request.current
    const controller = new AbortController()
    setBusy(true); setMask(null); setPreview(''); setProgress({ phase: 'Preparing image', percent: null }); setError(''); setWarning('')
    try {
      const scale = Math.min(1, MAX_SEGMENT_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
      const size = { resizeWidth: Math.max(1, Math.round(image.naturalWidth * scale)), resizeHeight: Math.max(1, Math.round(image.naturalHeight * scale)), resizeQuality: 'high' }
      let result
      if (typeof Worker !== 'undefined') {
        try {
          const worker = new Worker(new URL(`${import.meta.env.BASE_URL}ai/backgroundWorker.js`, location.origin))
          result = await new Promise(async (resolve, reject) => {
            running.current = { worker, controller, reject }
            worker.onmessage = ({ data }) => {
              if (data.type === 'progress') { if (mounted.current && id === request.current) setProgress(data.progress) }
              else if (data.type === 'result') resolve({ width: data.width, height: data.height, values: data.values })
              else if (data.type === 'error') reject(new Error(data.message))
            }
            worker.onerror = () => reject(new Error('Worker initialization failed.'))
            try { const bitmap = await createImageBitmap(image, size); if (controller.signal.aborted) { bitmap.close(); reject(new DOMException('Cancelled', 'AbortError')); return } worker.postMessage({ bitmap, assetBase: new URL(`${import.meta.env.BASE_URL}ai/`, location.origin).href }, [bitmap]) }
            catch (cause) { reject(cause) }
          })
          worker.terminate(); running.current = null
        } catch (cause) {
          running.current?.worker?.terminate(); running.current = null
          if (controller.signal.aborted || id !== request.current) throw cause
          if (!cause.message.includes('Worker initialization failed') && !cause.message.includes('ModuleFactory not set')) throw cause
          setWarning('The model could not initialize in a Web Worker; processing on the main thread may briefly pause the page.')
        }
      }
      if (!result) {
        const bitmap = await createImageBitmap(image, size)
        try {
          const { segmentPerson } = await import('../utils/backgroundSegmentation')
          result = await segmentPerson(bitmap, value => { if (mounted.current && id === request.current) setProgress(value) }, controller.signal)
        } finally { bitmap.close() }
      }
      if (!mounted.current || id !== request.current || controller.signal.aborted) return
      setMask(result); setProgress(null)
    } catch (cause) { if (mounted.current && id === request.current && cause.name !== 'AbortError') setError(cause.message) }
    finally { if (mounted.current && id === request.current) { setBusy(false); running.current = null } }
  }

  async function download() {
    if (!mask || !image) return
    setExporting(true); setError('')
    try {
      const blob = await exportBackground(image, mask, options, backgroundImage)
      if (mounted.current) downloadBlob(blob, `${filename.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '-') || 'background-removed'}.${BACKGROUND_FORMATS[options.format]}`)
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { if (mounted.current) setExporting(false) }
  }

  async function clearAiCache() {
    if (!('caches' in window)) { setWarning('Offline model caching is unavailable in this browser.'); return }
    try {
      await caches.delete('pixelfit-ai-v1')
      setWarning('Downloaded AI model files were cleared. An internet connection is needed before the next background removal.')
    } catch { setWarning('The AI model cache could not be cleared in this browser.') }
  }

  return <div className="space-y-6">
    {image && <details className="studio-card space-y-3 p-5">
      <summary className="cursor-pointer font-semibold">Gradient and mask refinement</summary>
      <button type="button" className="studio-input" onClick={() => setOptions(current => ({ ...current, mode: 'gradient' }))}>Use gradient background</button>
      {options.mode === 'gradient' && <div className="flex flex-wrap gap-3">
        {[['Start color', 'color', '#ffffff'], ['End color', 'endColor', '#818cf8']].map(([label, key, fallback]) => <label key={key}>{label} <input type="color" value={options[key] || fallback} onChange={e => setOptions(current => ({ ...current, [key]: e.target.value }))} /></label>)}
      </div>}
      {!mask && <button type="button" className="studio-input" disabled={busy} onClick={() => {
        setMask({ width: 256, height: Math.max(1, Math.round(256 * image.naturalHeight / Math.max(image.naturalWidth, image.naturalHeight))), values: new Float32Array(256 * Math.max(1, Math.round(256 * image.naturalHeight / Math.max(image.naturalWidth, image.naturalHeight)))).fill(1) })
        setCompare(0)
      }}>Start manual mask</button>}
      {mask && <>
        <div className="flex flex-wrap gap-4">
          {[['Edge softness', 'softness', 70], ['Foreground threshold', 'threshold', 50]].map(([label, key, value]) => <label key={key}>{label} <input type="range" min="5" max="95" value={options[key] ?? value} onChange={e => setOptions(current => ({ ...current, [key]: Number(e.target.value) }))} /></label>)}
          <label>Brush <select className="studio-input" value={brush} onChange={e => setBrush(e.target.value)}><option value="erase">Erase</option><option value="restore">Restore</option></select></label>
          <label>Brush size <input type="range" min="1" max="20" value={radius} onChange={e => setRadius(Number(e.target.value))} /></label>
        </div>
        <p className="text-sm">Paint on the original to edit its mask. Use the comparison preview to check the result. Erasing reveals the replacement background.</p>
        <img draggable={false} src={sourceUrl} alt="Original image for mask painting" className="block max-h-80 max-w-full touch-none cursor-crosshair" onPointerDown={paintMask} onPointerMove={paintMask} />
      </>}
    </details>}
    <div className="studio-card space-y-2 p-5 text-sm text-slate-600 dark:text-slate-300"><p><strong>On-device person segmentation.</strong> This model is designed for photos of people. Hair, fine edges, groups, objects, and busy scenes may need manual refinement elsewhere.</p><p>Opening this tool does not upload your image. Processing downloads about 15 MB of model/runtime files from this site on first use, then runs on your device. A modern browser with WebAssembly and enough memory is required. Large images may be slow or exceed device memory.</p><button type="button" onClick={clearAiCache} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">Clear downloaded AI model cache</button></div>
    {!compatible && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">This browser lacks WebAssembly, canvas, or image bitmap support needed for on-device segmentation.</p>}
    {!image ? <UploadZone onFile={handleFile} error={error} acceptedTypes={['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp']} supportedLabel="PNG, JPG, WebP, GIF, BMP" /> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3"><div className="studio-card p-5"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Before / after</h2><span className="text-xs text-slate-500">{image.naturalWidth} × {image.naturalHeight} px</span></div><div className="flex min-h-72 items-center justify-center rounded-xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-3 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]"><div className="relative max-h-[520px] max-w-full"><img src={preview || sourceUrl} alt={mask ? 'Background removed preview' : 'Original image'} className="block max-h-[520px] max-w-full object-contain" /><img src={sourceUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - compare}% 0 0)` }} />{mask && <div className="pointer-events-none absolute inset-y-0 w-px bg-white shadow" style={{ left: `${compare}%` }} />}</div></div>{mask && <label className="mt-4 block text-sm font-medium">Comparison: {compare}% original<input type="range" min="0" max="100" value={compare} onChange={event => setCompare(Number(event.target.value))} className="mt-3 w-full" /></label>}</div><button type="button" onClick={() => { cancel(); if (sourceRef.current) URL.revokeObjectURL(sourceRef.current); sourceRef.current = null; setImage(null); setSourceUrl(''); setMask(null); setError('') }} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Choose another image</button></div>
      <div data-editing-panel className="space-y-5 lg:col-span-2"><div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Remove background</h2><button type="button" onClick={process} disabled={busy || !compatible} className="studio-button w-full disabled:opacity-50">{busy ? 'Processing…' : mask ? 'Process again' : 'Remove background'}</button>{busy && <button type="button" onClick={cancel} className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700">Cancel</button>}{progress && <div role="status" className="text-sm"><p>{progress.phase}{progress.percent !== null ? ` · ${progress.percent}%` : ''}</p>{progress.percent !== null && <progress className="mt-2 w-full" max="100" value={progress.percent} />}</div>}</div>
        <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">New background</h2><label className="block text-sm font-medium">Background<select value={options.mode} onChange={event => setOptions(current => ({ ...current, mode: event.target.value, format: event.target.value === 'transparent' && current.format === 'image/jpeg' ? 'image/png' : current.format }))} className="studio-input mt-2 w-full"><option value="transparent">Transparent</option><option value="solid">Solid color</option><option value="gradient">Gradient</option><option value="image">Custom image</option></select></label>{options.mode === 'solid' && <label className="flex items-center gap-3 text-sm font-medium">Color<input type="color" value={options.color} onChange={event => setOptions(current => ({ ...current, color: event.target.value }))} />{options.color}</label>}{options.mode === 'image' && <label className="block text-sm font-medium">Background image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" className="mt-2 block w-full text-sm" onChange={event => { loadBackground(event.target.files?.[0]); event.target.value = '' }} />{backgroundUrl && <img src={backgroundUrl} alt="Selected background" className="mt-3 h-24 max-w-full rounded-lg object-contain" />}</label>}</div>
        <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Export</h2><label className="block text-sm font-medium">Format<select value={options.format} onChange={event => setOptions(current => ({ ...current, format: event.target.value }))} className="studio-input mt-2 w-full"><option value="image/png">PNG</option><option value="image/webp">WebP</option>{options.mode !== 'transparent' && <option value="image/jpeg">JPG</option>}</select></label><label className="block text-sm font-medium">File name<input value={filename} onChange={event => setFilename(event.target.value)} className="studio-input mt-2 w-full" /></label><button type="button" onClick={download} disabled={!mask || exporting || options.mode === 'image' && !backgroundImage} className="studio-button w-full disabled:opacity-50">{exporting ? 'Exporting…' : 'Download image'}</button><p className="text-xs text-slate-500">Export keeps the source pixel dimensions. The AI mask is estimated at lower resolution and scaled to the original.</p></div>
      </div>
    </div>}
    {warning && <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">{warning}</p>}
    {error && image && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
