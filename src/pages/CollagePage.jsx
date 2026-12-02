import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import { COLLAGE_FORMATS, COLLAGE_LAYOUTS, defaultItemSettings, exportCollage, renderCollage } from '../utils/collageImage'

const accepted = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp'])
const defaults = { layout: 'grid', columns: '2', width: '2400', height: '1600', spacing: '20', radius: '16', border: '0', borderColor: '#ffffff', background: '#ffffff', transparent: false, format: 'image/png', quality: '90', filename: 'image-collage' }
let nextId = 1

export default function CollagePage() {
  const [items, setItems] = useState([]), [settings, setSettings] = useState(defaults)
  const [preview, setPreview] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [adding, setAdding] = useState(false), [dragging, setDragging] = useState(false)
  const inputRef = useRef(null), urls = useRef(new Set()), previewRef = useRef(null), mounted = useRef(true), previewRequest = useRef(0), addingRef = useRef(false), itemRef = useRef(items), dragId = useRef(null)
  itemRef.current = items
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; previewRequest.current++; for (const url of urls.current) URL.revokeObjectURL(url); if (previewRef.current) URL.revokeObjectURL(previewRef.current) } }, [])

  useEffect(() => {
    const id = ++previewRequest.current
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = null; setPreview('')
    if (!items.length) return
    const timer = setTimeout(async () => {
      try {
        const canvas = renderCollage(items, settings, 1000)
        const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Preview could not be encoded.')), settings.format, Number(settings.quality) / 100))
        if (!mounted.current || id !== previewRequest.current) return
        const url = URL.createObjectURL(blob); previewRef.current = url; setPreview(url)
      } catch (cause) { if (mounted.current && id === previewRequest.current) setError(cause.message) }
    }, 140)
    return () => clearTimeout(timer)
  }, [items, settings])

  async function addFiles(files) {
    if (busy || addingRef.current) return
    const incoming = [...files]; if (!incoming.length) return
    addingRef.current = true; setAdding(true); setError('')
    try {
      const slots = Math.max(0, 30 - itemRef.current.length)
      const availableBytes = 200 * 1024 * 1024 - itemRef.current.reduce((sum, item) => sum + item.file.size, 0)
      let bytes = 0
      const selected = incoming.filter(file => { if (!accepted.has(file.type) || file.size > 25 * 1024 * 1024 || bytes + file.size > availableBytes) return false; bytes += file.size; return true }).slice(0, slots)
      if (selected.length !== incoming.length) setError('Some images were skipped. Use PNG, JPG, WebP, GIF, or BMP, up to 25 MB each, 30 images, and 200 MB total.')
      let pixels = itemRef.current.reduce((sum, item) => sum + item.img.naturalWidth * item.img.naturalHeight, 0)
      for (const file of selected) {
        try {
          const loaded = await loadImage(file)
          if (!mounted.current) { URL.revokeObjectURL(loaded.url); break }
          const nextPixels = loaded.img.naturalWidth * loaded.img.naturalHeight
          if (nextPixels > 40_000_000 || pixels + nextPixels > 100_000_000) {
            URL.revokeObjectURL(loaded.url)
            setError('Some images were skipped. Each source is limited to 40 megapixels and the collage to 100 megapixels of decoded sources to protect browser memory.')
            continue
          }
          pixels += nextPixels
          urls.current.add(loaded.url)
          setItems(current => {
            const index = current.length
            const frame = { x: 5 + index % 3 * 18, y: 5 + Math.floor(index / 3) % 3 * 16, width: 58, height: 58 }
            return [...current, { id: nextId++, file, img: loaded.img, url: loaded.url, ...defaultItemSettings, frame }]
          })
        } catch { if (mounted.current) setError('One or more images could not be read and were skipped.') }
      }
    } finally { addingRef.current = false; if (mounted.current) setAdding(false) }
  }
  function update(key, value) { setSettings(current => ({ ...current, [key]: value })); setError('') }
  function updateItem(id, key, value) { setItems(current => current.map(item => item.id === id ? { ...item, [key]: value } : item)); setError('') }
  function updateFrame(id, key, value) { setItems(current => current.map(item => item.id === id ? { ...item, frame: { ...item.frame, [key]: value } } : item)); setError('') }
  function remove(id) { setItems(current => { const item = current.find(entry => entry.id === id); if (item) { URL.revokeObjectURL(item.url); urls.current.delete(item.url) } return current.filter(entry => entry.id !== id) }) }
  function move(id, target) { setItems(current => { const from = current.findIndex(item => item.id === id); if (from < 0 || target < 0 || target >= current.length || from === target) return current; const next = [...current], [item] = next.splice(from, 1); next.splice(target, 0, item); return next }) }
  function dropOn(targetId) { const source = dragId.current; dragId.current = null; if (!source || source === targetId) return; setItems(current => { const from = current.findIndex(item => item.id === source), to = current.findIndex(item => item.id === targetId); if (from < 0 || to < 0) return current; const next = [...current], [item] = next.splice(from, 1); next.splice(to, 0, item); return next }) }

  async function download() {
    if (!items.length || busy) return
    setBusy(true); setError('')
    try {
      const blob = await exportCollage(items, settings)
      if (mounted.current) downloadBlob(blob, `${settings.filename.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '-') || 'image-collage'}.${COLLAGE_FORMATS[settings.format]}`)
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { if (mounted.current) setBusy(false) }
  }

  return <div className="space-y-6"><div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">Merge images into a strip, grid, feature layout, or custom freeform collage. Reorder the images, adjust each crop, and export at your chosen pixel dimensions. Processing stays in this browser.</div><div className="grid gap-6 lg:grid-cols-5"><div className="space-y-5 lg:col-span-3">
    <div className={`studio-card border-dashed p-7 text-center ${dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files) }}><input ref={inputRef} aria-label="Select collage images" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" multiple className="sr-only" onChange={event => { addFiles(event.target.files); event.target.value = '' }} /><p className="font-semibold">Drop images here or select files</p><p className="mt-2 text-sm text-slate-500">PNG, JPG, WebP, GIF, BMP · up to 30 images</p><button type="button" onClick={() => inputRef.current?.click()} disabled={busy || adding} className="studio-button mt-4 disabled:opacity-50">{adding ? 'Adding…' : 'Select images'}</button></div>
    {items.length > 0 && <div className="studio-card p-5"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Live preview</h2><span className="text-xs text-slate-500">{settings.width} × {settings.height} px output</span></div><div className="flex min-h-64 items-center justify-center rounded-xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-4 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]">{preview ? <img src={preview} alt="Collage preview" className="max-h-[560px] max-w-full object-contain" /> : <span className="text-sm text-slate-500">Preparing preview…</span>}</div><p className="mt-3 text-xs text-slate-500">Preview is scaled for speed. Download uses full output dimensions.</p></div>}
    {items.length > 0 && <div className="studio-card p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Images ({items.length})</h2><span className="text-xs text-slate-500">Drag to reorder or use arrows</span></div><ul className="space-y-3">{items.map((item, index) => <li key={item.id} draggable={!busy} onDragStart={event => { dragId.current = item.id; event.dataTransfer.effectAllowed = 'move' }} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); dropOn(item.id) }} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><div className="flex items-center gap-3"><span className="w-5 shrink-0 text-sm font-semibold text-slate-500">{index + 1}</span><img src={item.url} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-slate-100 object-contain dark:bg-slate-800" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold" title={item.file.name}>{item.file.name}</p><p className="text-xs text-slate-500">{item.img.naturalWidth} × {item.img.naturalHeight} px · {formatBytes(item.file.size)}</p></div><button type="button" onClick={() => move(item.id, index - 1)} disabled={busy || index === 0} aria-label={`Move ${item.file.name} up`} className="rounded-lg p-2 disabled:opacity-30"><ArrowUp size={17} /></button><button type="button" onClick={() => move(item.id, index + 1)} disabled={busy || index === items.length - 1} aria-label={`Move ${item.file.name} down`} className="rounded-lg p-2 disabled:opacity-30"><ArrowDown size={17} /></button><button type="button" onClick={() => remove(item.id)} disabled={busy} aria-label={`Remove ${item.file.name}`} className="rounded-lg p-2 text-rose-600 disabled:opacity-30"><Trash2 size={17} /></button></div><details className="mt-3 text-sm"><summary className="cursor-pointer font-medium text-indigo-600 dark:text-indigo-400">Crop and position</summary><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="font-medium">Frame mode<select value={item.crop} onChange={event => updateItem(item.id, 'crop', event.target.value)} className="studio-input mt-2 w-full"><option value="fill">Fill and crop</option><option value="fit">Fit whole image</option></select></label><label className="font-medium">Zoom: {Math.round(item.zoom * 100)}%<input type="range" min="1" max="4" step="0.01" value={item.zoom} onChange={event => updateItem(item.id, 'zoom', Number(event.target.value))} className="mt-4 w-full" /></label><label className="font-medium">Horizontal position: {Math.round(item.x * 100)}%<input type="range" min="0" max="100" value={Math.round(item.x * 100)} onChange={event => updateItem(item.id, 'x', Number(event.target.value) / 100)} className="mt-4 w-full" /></label><label className="font-medium">Vertical position: {Math.round(item.y * 100)}%<input type="range" min="0" max="100" value={Math.round(item.y * 100)} onChange={event => updateItem(item.id, 'y', Number(event.target.value) / 100)} className="mt-4 w-full" /></label></div>{settings.layout === 'freeform' && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Left %', 'x'], ['Top %', 'y'], ['Width %', 'width'], ['Height %', 'height']].map(([label, key]) => <label key={key} className="text-xs font-medium">{label}<input type="number" min="0" max="100" step="1" value={item.frame[key]} onChange={event => updateFrame(item.id, key, event.target.value)} className="studio-input mt-2 w-full" /></label>)}</div>}</details></li>)}</ul></div>}
  </div><div data-editing-panel className="space-y-5 lg:col-span-2"><div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Layout</h2><label className="block text-sm font-medium">Layout style<select value={settings.layout} onChange={event => update('layout', event.target.value)} className="studio-input mt-2 w-full">{COLLAGE_LAYOUTS.map(layout => <option key={layout.value} value={layout.value}>{layout.label}</option>)}</select></label>{settings.layout === 'grid' && <label className="block text-sm font-medium">Columns<input type="number" min="1" max="10" value={settings.columns} onChange={event => update('columns', event.target.value)} className="studio-input mt-2 w-full" /></label>}{settings.layout === 'freeform' && <p className="text-xs text-slate-500">Set each image’s frame position and size in its Crop and position controls. Later images appear on top.</p>}<div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Output width (px)<input type="number" min="1" max="16384" value={settings.width} onChange={event => update('width', event.target.value)} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Output height (px)<input type="number" min="1" max="16384" value={settings.height} onChange={event => update('height', event.target.value)} className="studio-input mt-2 w-full" /></label></div><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Spacing (px)<input type="number" min="0" max="1000" value={settings.spacing} onChange={event => update('spacing', event.target.value)} disabled={settings.layout === 'freeform'} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Corner radius (px)<input type="number" min="0" max="1000" value={settings.radius} onChange={event => update('radius', event.target.value)} className="studio-input mt-2 w-full" /></label></div><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Border (px)<input type="number" min="0" max="1000" value={settings.border} onChange={event => update('border', event.target.value)} className="studio-input mt-2 w-full" /></label><label className="flex items-center gap-2 text-sm font-medium">Border color<input type="color" value={settings.borderColor} onChange={event => update('borderColor', event.target.value)} /></label></div><label className="flex items-center gap-2 text-sm font-medium">Background color<input type="color" value={settings.background} onChange={event => update('background', event.target.value)} /></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.transparent} onChange={event => update('transparent', event.target.checked)} />Transparent gaps (PNG or WebP)</label></div>
    <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Export</h2><label className="block text-sm font-medium">Format<select value={settings.format} onChange={event => update('format', event.target.value)} className="studio-input mt-2 w-full"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label><label className="block text-sm font-medium">Quality: {settings.quality}%<input type="range" min="10" max="100" value={settings.quality} disabled={settings.format === 'image/png'} onChange={event => update('quality', event.target.value)} className="mt-3 w-full" /></label><label className="block text-sm font-medium">File name<input value={settings.filename} onChange={event => update('filename', event.target.value)} className="studio-input mt-2 w-full" /></label><button type="button" onClick={download} disabled={busy || adding || !items.length} className="studio-button w-full disabled:opacity-50">{busy ? 'Rendering…' : 'Download collage'}</button><p className="text-xs text-slate-500">PNG and WebP can keep transparent gaps. JPG fills them with the chosen background color.</p></div></div></div>{error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}</div>
}
