import { useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import { ArrowDown, ArrowUp, RotateCcw, RotateCcw as UndoIcon, RotateCw, Trash2 } from 'lucide-react'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import { useLocalHistory } from '../hooks/useLocalHistory'
import { deleteWatermarkPreset, saveWatermarkPreset } from '../utils/localHistory'
import { clamp01, exportWatermark, initialWatermark, renderWatermark, validateWatermark, WATERMARK_ALIGNMENTS, WATERMARK_FONTS, watermarkFilename } from '../utils/watermarkImage'

const accepted = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/bmp', 'image/gif'])
let nextId = 1

export default function WatermarkPage() {
  const [items, setItems] = useState([])
  const localHistory = useLocalHistory()
  const [presetName, setPresetName] = useState('')
  const [history, setHistory] = useState([{ settings: initialWatermark, logo: null }])
  const [historyIndex, setHistoryIndex] = useState(0)
  const snapshot = history[historyIndex]
  const { settings, logo } = snapshot
  const [preview, setPreview] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [progress, setProgress] = useState({ done: 0, total: 0 }), [adding, setAdding] = useState(false), [dragging, setDragging] = useState(false)
  const filesRef = useRef(null), urls = useRef(new Set()), previewRef = useRef(null), mounted = useRef(true), itemRef = useRef(items), addingRef = useRef(false), previewRequest = useRef(0), pointerStart = useRef(null)
  itemRef.current = items
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; previewRequest.current++; for (const url of urls.current) URL.revokeObjectURL(url); if (previewRef.current) URL.revokeObjectURL(previewRef.current) } }, [])
  function commit(next) { setHistory(current => [...current.slice(0, historyIndex + 1), next].slice(-40)); setHistoryIndex(current => Math.min(current + 1, 39)); setError('') }
  function change(key, value) { commit({ ...snapshot, settings: { ...settings, [key]: value } }) }
  function reset() { commit({ settings: initialWatermark, logo: null }) }
  function undo() { if (historyIndex > 0) { setHistoryIndex(historyIndex - 1); setError('') } }
  function redo() { if (historyIndex < history.length - 1) { setHistoryIndex(historyIndex + 1); setError('') } }
  async function addFiles(files) {
    if (busy || addingRef.current) return
    const incoming = [...files]; if (!incoming.length) return
    addingRef.current = true; setAdding(true); setError('')
    try {
      const availableCount = Math.max(0, 50 - itemRef.current.length)
      const availableBytes = 200 * 1024 * 1024 - itemRef.current.reduce((sum, item) => sum + item.file.size, 0)
      let bytes = 0
      const selected = incoming.filter(file => { if (!accepted.has(file.type) || file.size > 25 * 1024 * 1024 || bytes + file.size > availableBytes) return false; bytes += file.size; return true }).slice(0, availableCount)
      if (selected.length !== incoming.length) setError('Some files were skipped. Use PNG, JPG, WebP, BMP, or GIF; up to 25 MB each, 50 images, and 200 MB total.')
      for (const file of selected) {
        try {
          const loaded = await loadImage(file)
          if (!mounted.current) { URL.revokeObjectURL(loaded.url); break }
          urls.current.add(loaded.url)
          setItems(current => [...current, { id: nextId++, file, img: loaded.img, url: loaded.url }])
        } catch { if (mounted.current) setError('One or more images could not be read and were skipped.') }
      }
    } finally { addingRef.current = false; if (mounted.current) setAdding(false) }
  }
  async function addLogo(file) {
    if (!file) return
    if (!accepted.has(file.type) || file.size > 10 * 1024 * 1024) { setError('Choose a logo image under 10 MB.'); return }
    try {
      const loaded = await loadImage(file)
      URL.revokeObjectURL(loaded.url)
      if (mounted.current) commit({ settings: { ...settings, kind: 'logo' }, logo: loaded.img })
    } catch (cause) { if (mounted.current) setError(cause.message) }
  }
  function remove(id) { setItems(current => { const item = current.find(entry => entry.id === id); if (item) { URL.revokeObjectURL(item.url); urls.current.delete(item.url) } return current.filter(entry => entry.id !== id) }) }
  function move(id, direction) { setItems(current => { const from = current.findIndex(item => item.id === id), to = from + direction; if (from < 0 || to < 0 || to >= current.length) return current; const next = [...current]; [next[from], next[to]] = [next[to], next[from]]; return next }) }
  useEffect(() => {
    const request = ++previewRequest.current
    const image = items[0]?.img
    try { validateWatermark(settings, logo) } catch { if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = null; setPreview(''); return }
    if (!image) { if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = null; setPreview(''); return }
    const timer = setTimeout(async () => {
      try {
        const canvas = renderWatermark(image, settings, logo, 900)
        const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Preview failed.')), settings.format, settings.quality / 100))
        if (!mounted.current || request !== previewRequest.current) return
        const url = URL.createObjectURL(blob); if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = url; setPreview(url)
      } catch (cause) { if (mounted.current && request === previewRequest.current) setError(cause.message) }
    }, 120)
    return () => clearTimeout(timer)
  }, [items, settings, logo])
  function pointerPosition(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: clamp01((event.clientX - rect.left) / rect.width), y: clamp01((event.clientY - rect.top) / rect.height) }
  }
  async function exportImages() {
    if (!items.length || busy) return
    setBusy(true); setError(''); setProgress({ done: 0, total: items.length })
    try {
      validateWatermark(settings, logo)
      if (items.length === 1) {
        const blob = await exportWatermark(items[0].img, settings, logo)
        if (mounted.current) { setProgress({ done: 1, total: 1 }); downloadBlob(blob, watermarkFilename(items[0].file.name, settings.format)) }
      } else {
        const zip = new JSZip(), used = new Set()
        for (let index = 0; index < items.length; index++) {
          const item = items[index]
          const blob = await exportWatermark(item.img, settings, logo)
          let name = watermarkFilename(item.file.name, settings.format)
          const dot = name.lastIndexOf('.'), stem = name.slice(0, dot), extension = name.slice(dot)
          let suffix = 2
          while (used.has(name.toLowerCase())) name = `${stem}-${suffix++}${extension}`
          used.add(name.toLowerCase()); zip.file(name, blob)
          if (mounted.current) setProgress({ done: index + 1, total: items.length })
          await new Promise(resolve => setTimeout(resolve, 0))
        }
        const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
        if (mounted.current) downloadBlob(blob, 'watermarked-images.zip')
      }
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { if (mounted.current) setBusy(false) }
  }
  return <div className="space-y-6"><div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">Add a text or logo mark to one image or a batch. All processing stays in your browser. PNG and WebP preserve source transparency; JPG uses a white background.</div><div className="grid gap-6 lg:grid-cols-5"><div className="space-y-5 lg:col-span-3">
    <div className={`studio-card border-dashed p-7 text-center ${dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files) }}><input ref={filesRef} aria-label="Select images to watermark" type="file" accept="image/png,image/jpeg,image/webp,image/bmp,image/gif" multiple className="sr-only" onChange={event => { addFiles(event.target.files); event.target.value = '' }} /><p className="font-semibold">Drop images here or select files</p><p className="mt-2 text-sm text-slate-500">PNG, JPG, WebP, BMP, GIF · up to 50 images</p><button type="button" onClick={() => filesRef.current?.click()} disabled={busy || adding} className="studio-button mt-4 disabled:opacity-50">{adding ? 'Adding…' : 'Select images'}</button></div>
    {items.length > 0 && <div className="studio-card p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Preview</h2><span className="text-xs text-slate-500">Drag on the image to position the mark</span></div><div className="flex min-h-56 items-center justify-center rounded-xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-3 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]">{preview ? <img src={preview} alt="Watermarked image preview" className="max-h-[520px] max-w-full cursor-move object-contain touch-none" onPointerDown={event => { if (settings.tiled) return; event.currentTarget.setPointerCapture(event.pointerId); const nextIndex = Math.min(historyIndex + 1, 39); setHistory(current => [...current.slice(0, historyIndex + 1), snapshot].slice(-40)); setHistoryIndex(nextIndex); pointerStart.current = { origin: { x: settings.x, y: settings.y }, pointer: pointerPosition(event), index: nextIndex } }} onPointerMove={event => { if (!pointerStart.current) return; const point = pointerPosition(event), start = pointerStart.current; setHistory(current => { const next = [...current]; next[start.index] = { ...next[start.index], settings: { ...next[start.index].settings, x: clamp01(start.origin.x + point.x - start.pointer.x), y: clamp01(start.origin.y + point.y - start.pointer.y), alignment: 'Custom' } }; return next }) }} onPointerUp={event => { if (pointerStart.current) { pointerStart.current = null; event.currentTarget.releasePointerCapture(event.pointerId) } }} onPointerCancel={() => { pointerStart.current = null }} /> : <span className="text-sm text-slate-500">{settings.kind === 'logo' && !logo ? 'Upload a logo to preview' : 'Preparing preview…'}</span>}</div><p className="mt-3 text-xs text-slate-500">Previewing the first image. Exports retain each source image’s pixel dimensions.</p></div>}
    {items.length > 0 && <div className="studio-card p-5"><h2 className="mb-4 font-display text-lg font-semibold">Images ({items.length})</h2><ul className="space-y-2">{items.map((item, index) => <li key={item.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2 dark:border-slate-700"><img src={item.url} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-slate-100 object-contain dark:bg-slate-800" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.file.name}</p><p className="text-xs text-slate-500">{item.img.naturalWidth} × {item.img.naturalHeight} · {formatBytes(item.file.size)}</p></div><button type="button" onClick={() => move(item.id, -1)} disabled={busy || index === 0} aria-label={`Move ${item.file.name} up`} className="rounded-lg p-2 disabled:opacity-30"><ArrowUp size={17} /></button><button type="button" onClick={() => move(item.id, 1)} disabled={busy || index === items.length - 1} aria-label={`Move ${item.file.name} down`} className="rounded-lg p-2 disabled:opacity-30"><ArrowDown size={17} /></button><button type="button" onClick={() => remove(item.id)} disabled={busy} aria-label={`Remove ${item.file.name}`} className="rounded-lg p-2 text-rose-600 disabled:opacity-30"><Trash2 size={17} /></button></li>)}</ul></div>}
  </div><div data-editing-panel className="space-y-5 lg:col-span-2"><div className="studio-card space-y-4 p-5"><div className="flex items-center justify-between gap-2"><h2 className="font-display text-lg font-semibold">Watermark</h2><div className="flex gap-1"><button type="button" onClick={undo} disabled={historyIndex === 0} aria-label="Undo" className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"><UndoIcon size={17} /></button><button type="button" onClick={redo} disabled={historyIndex === history.length - 1} aria-label="Redo" className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"><RotateCw size={17} /></button><button type="button" onClick={reset} aria-label="Reset watermark" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"><RotateCcw size={17} /></button></div></div><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => change('kind', 'text')} aria-pressed={settings.kind === 'text'} className={`rounded-lg border p-2 text-sm ${settings.kind === 'text' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20' : 'border-slate-300 dark:border-slate-700'}`}>Text</button><button type="button" onClick={() => change('kind', 'logo')} aria-pressed={settings.kind === 'logo'} className={`rounded-lg border p-2 text-sm ${settings.kind === 'logo' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20' : 'border-slate-300 dark:border-slate-700'}`}>Logo</button></div>{settings.kind === 'text' ? <><label className="block text-sm font-medium">Text<input value={settings.text} maxLength={200} onChange={e => change('text', e.target.value)} className="studio-input mt-2 w-full" /></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Font<select value={settings.font} onChange={e => change('font', e.target.value)} className="studio-input mt-2 w-full">{Object.keys(WATERMARK_FONTS).map(font => <option key={font}>{font}</option>)}</select></label><label className="text-sm font-medium">Color<input type="color" value={settings.color} onChange={e => change('color', e.target.value)} className="mt-2 block h-10 w-full" /></label></div></> : <label className="block text-sm font-medium">Logo image<input type="file" accept="image/png,image/jpeg,image/webp,image/bmp,image/gif" className="mt-2 block w-full text-sm" onChange={e => { addLogo(e.target.files?.[0]); e.target.value = '' }} />{logo && <span className="mt-1 block text-xs text-slate-500">Logo loaded: {logo.naturalWidth} × {logo.naturalHeight} px</span>}</label>}{[['Size (% of image width)', 'size', 1, 80], ['Opacity', 'opacity', 0, 100], ['Rotation', 'rotation', -180, 180]].map(([label, key, min, max]) => <label key={key} className="block text-sm font-medium">{label}: {settings[key]}<input type="range" min={min} max={max} value={settings[key]} onChange={e => change(key, Number(e.target.value))} className="mt-3 w-full" /></label>)}<label className="block text-sm font-medium">Alignment<select value={settings.alignment} onChange={e => { const name = e.target.value; const point = WATERMARK_ALIGNMENTS[name]; commit({ ...snapshot, settings: { ...settings, alignment: name, ...(point ? { x: point[0], y: point[1] } : {}) } }) }} className="studio-input mt-2 w-full"><option>Custom</option>{Object.keys(WATERMARK_ALIGNMENTS).map(name => <option key={name}>{name}</option>)}</select></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Horizontal position ({Math.round(settings.x * 100)}%)<input type="range" min="0" max="100" value={Math.round(settings.x * 100)} onChange={e => commit({ ...snapshot, settings: { ...settings, x: Number(e.target.value) / 100, alignment: 'Custom' } })} className="mt-3 w-full" /></label><label className="text-sm font-medium">Vertical position ({Math.round(settings.y * 100)}%)<input type="range" min="0" max="100" value={Math.round(settings.y * 100)} onChange={e => commit({ ...snapshot, settings: { ...settings, y: Number(e.target.value) / 100, alignment: 'Custom' } })} className="mt-3 w-full" /></label></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.tiled} onChange={e => change('tiled', e.target.checked)} />Repeated tiled pattern</label>{settings.tiled && <label className="block text-sm font-medium">Tile spacing: {settings.spacing}%<input type="range" min="5" max="100" value={settings.spacing} onChange={e => change('spacing', Number(e.target.value))} className="mt-3 w-full" /></label>}</div>
    <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Branding presets</h2><p className="text-xs text-slate-500 dark:text-slate-400">Presets save text and placement settings on this device. Logo images are never saved.</p><label className="block text-sm font-medium">Preset name<input value={presetName} maxLength={60} onChange={event => setPresetName(event.target.value)} className="studio-input mt-2 w-full" /></label><button type="button" onClick={() => { try { validateWatermark(settings, logo); saveWatermarkPreset(presetName, settings); setPresetName(''); setError('') } catch (cause) { setError(cause.message) } }} className="studio-input text-sm">Save settings</button>{localHistory.watermarkPresets.length > 0 && <ul className="space-y-2">{localHistory.watermarkPresets.map(preset => <li key={preset.id} className="flex items-center justify-between gap-2 text-sm"><button type="button" onClick={() => { commit({ settings: preset.settings, logo: null }); if (preset.settings.kind === 'logo') setError('Add a logo image to use this preset. Logo files are not saved.') }} className="min-w-0 truncate text-left text-indigo-600 dark:text-indigo-300">{preset.name}</button><button type="button" onClick={() => deleteWatermarkPreset(preset.id)} aria-label={`Delete ${preset.name}`} className="text-rose-600"><Trash2 size={16} /></button></li>)}</ul>}</div>
    <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Export</h2><label className="block text-sm font-medium">Format<select value={settings.format} onChange={e => change('format', e.target.value)} className="studio-input mt-2 w-full"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label><label className="block text-sm font-medium">Quality: {settings.quality}%<input type="range" min="10" max="100" value={settings.quality} disabled={settings.format === 'image/png'} onChange={e => change('quality', Number(e.target.value))} className="mt-3 w-full" /></label><button type="button" onClick={exportImages} disabled={busy || adding || !items.length || settings.kind === 'logo' && !logo} className="studio-button w-full disabled:opacity-50">{busy ? 'Processing…' : items.length > 1 ? 'Download all as ZIP' : 'Download image'}</button>{busy && <div role="status" className="text-sm">{progress.done} of {progress.total} images processed<progress value={progress.done} max={progress.total} className="mt-2 w-full" /></div>}</div></div></div>{error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}</div>
}
