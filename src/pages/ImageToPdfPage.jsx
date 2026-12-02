import { useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { buildPdf, pageSettings, safePdfName } from '../utils/imagePdf'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'

const accepted = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/bmp', 'image/gif'])
const initial = { paper: 'A4', customWidth: '210', customHeight: '297', orientation: 'portrait', margin: '10', placement: 'fit', encoding: 'jpeg', quality: '85', resolution: '150', filename: 'my-images', exportMode: 'combined' }
let nextId = 1

export default function ImageToPdfPage() {
  const [items, setItems] = useState([])
  const [settings, setSettings] = useState(initial)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const inputRef = useRef(null), mounted = useRef(true), urls = useRef(new Set()), itemRef = useRef([]), dragId = useRef(null), addingRef = useRef(false)
  itemRef.current = items
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; for (const url of urls.current) URL.revokeObjectURL(url); urls.current.clear() } }, [])
  const update = (key, value) => { setSettings(current => ({ ...current, [key]: value })); setError('') }

  async function addFiles(files) {
    if (busy || addingRef.current) return
    const incoming = [...files]
    if (!incoming.length) return
    addingRef.current = true; setAdding(true); setError('')
    try {
      const allowedCount = Math.max(0, 50 - itemRef.current.length)
      const availableBytes = 200 * 1024 * 1024 - itemRef.current.reduce((sum, item) => sum + item.file.size, 0)
      let bytes = 0
      const selected = incoming.filter(file => {
        if (!accepted.has(file.type) || file.size > 25 * 1024 * 1024 || bytes + file.size > availableBytes) return false
        bytes += file.size; return true
      }).slice(0, allowedCount)
      if (selected.length !== incoming.length) setError('Some files were skipped. Use PNG, JPG, WebP, BMP, or GIF, up to 25 MB each, 50 images and 200 MB total.')
      for (const file of selected) {
        try {
          const loaded = await loadImage(file)
          if (!mounted.current) { URL.revokeObjectURL(loaded.url); break }
          urls.current.add(loaded.url)
          setItems(current => [...current, { id: nextId++, file, image: loaded.img, url: loaded.url }])
        } catch { if (mounted.current) setError('One or more images could not be read and were skipped.') }
      }
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { addingRef.current = false; if (mounted.current) setAdding(false) }
  }
  function remove(id) {
    setItems(current => {
      const item = current.find(entry => entry.id === id)
      if (item) { URL.revokeObjectURL(item.url); urls.current.delete(item.url) }
      return current.filter(entry => entry.id !== id)
    })
  }
  function move(id, target) {
    setItems(current => { const from = current.findIndex(item => item.id === id); if (from < 0 || target < 0 || target >= current.length || from === target) return current; const next = [...current]; const [item] = next.splice(from, 1); next.splice(target, 0, item); return next })
  }
  function dropOn(targetId) {
    const fromId = dragId.current; dragId.current = null
    if (!fromId || fromId === targetId) return
    setItems(current => { const from = current.findIndex(item => item.id === fromId), to = current.findIndex(item => item.id === targetId); if (from < 0 || to < 0) return current; const next = [...current]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next })
  }
  async function exportPdf() {
    if (!items.length || busy || adding) return
    setBusy(true); setError(''); setProgress({ done: 0, total: items.length })
    try {
      pageSettings(settings)
      if (settings.exportMode === 'combined') {
        const pdf = await buildPdf(items, settings, (done, total) => { if (mounted.current) setProgress({ done, total }) })
        if (mounted.current) downloadBlob(pdf, safePdfName(settings.filename))
      } else {
        const zip = new JSZip(), used = new Set()
        for (let index = 0; index < items.length; index++) {
          const item = items[index]
          const pdf = await buildPdf([item], settings)
          let name = safePdfName(item.file.name.replace(/\.[^.]+$/, ''))
          const stem = name.slice(0, -4)
          let duplicate = 2
          while (used.has(name.toLowerCase())) name = `${stem}-${duplicate++}.pdf`
          used.add(name.toLowerCase()); zip.file(name, pdf)
          if (mounted.current) setProgress({ done: index + 1, total: items.length })
          await new Promise(resolve => setTimeout(resolve, 0))
        }
        const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
        if (mounted.current) downloadBlob(blob, safePdfName(settings.filename).replace(/\.pdf$/, '-separate.zip'))
      }
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { if (mounted.current) setBusy(false) }
  }
  return <div className="space-y-6">
    <div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">Turn images into PDFs entirely in your browser. Images are placed on pages in the order shown below and are never uploaded to a server.</div>
    <div className="grid gap-6 lg:grid-cols-5"><div className="space-y-5 lg:col-span-3">
      <div className={`studio-card border-dashed p-7 text-center ${dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files) }}><input ref={inputRef} aria-label="Select images for PDF" type="file" accept="image/png,image/jpeg,image/webp,image/bmp,image/gif" multiple className="sr-only" onChange={event => { addFiles(event.target.files); event.target.value = '' }} /><p className="font-semibold">Drop images here or select files</p><p className="mt-2 text-sm text-slate-500">PNG, JPG, WebP, BMP, GIF · up to 50 images</p><button type="button" onClick={() => inputRef.current?.click()} disabled={busy || adding} className="studio-button mt-4 disabled:opacity-50">{adding ? 'Adding images…' : 'Select images'}</button></div>
      {items.length > 0 && <div className="studio-card p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Pages ({items.length})</h2><span className="text-xs text-slate-500">Drag to reorder, or use the arrow buttons</span></div><ul className="space-y-3">{items.map((item, index) => <li key={item.id} draggable={!busy} onDragStart={event => { dragId.current = item.id; event.dataTransfer.effectAllowed = 'move' }} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); dropOn(item.id) }} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span className="w-5 shrink-0 text-sm font-semibold text-slate-500">{index + 1}</span><img src={item.url} alt={`Preview of ${item.file.name}`} className="h-20 w-20 shrink-0 rounded-lg bg-slate-100 object-contain dark:bg-slate-800" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold" title={item.file.name}>{item.file.name}</p><p className="text-xs text-slate-500">{item.image.naturalWidth} × {item.image.naturalHeight} px · {formatBytes(item.file.size)}</p></div><div className="flex shrink-0 gap-1"><button type="button" onClick={() => move(item.id, index - 1)} disabled={busy || index === 0} aria-label={`Move ${item.file.name} up`} className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"><ArrowUp size={17} /></button><button type="button" onClick={() => move(item.id, index + 1)} disabled={busy || index === items.length - 1} aria-label={`Move ${item.file.name} down`} className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"><ArrowDown size={17} /></button><button type="button" onClick={() => remove(item.id)} disabled={busy} aria-label={`Remove ${item.file.name}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:hover:bg-rose-950"><Trash2 size={17} /></button></div></li>)}</ul></div>}
    </div><div data-editing-panel className="space-y-5 lg:col-span-2"><div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Page layout</h2><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Paper<select value={settings.paper} onChange={e => update('paper', e.target.value)} className="studio-input mt-2 w-full"><option>A4</option><option>A3</option><option>Letter</option><option>Custom</option></select></label><label className="text-sm font-medium">Orientation<select value={settings.orientation} onChange={e => update('orientation', e.target.value)} className="studio-input mt-2 w-full"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label></div>{settings.paper === 'Custom' && <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Width (mm)<input type="number" min="25" max="1000" value={settings.customWidth} onChange={e => update('customWidth', e.target.value)} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Height (mm)<input type="number" min="25" max="1000" value={settings.customHeight} onChange={e => update('customHeight', e.target.value)} className="studio-input mt-2 w-full" /></label></div>}<div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Margins (mm)<input type="number" min="0" max="100" value={settings.margin} onChange={e => update('margin', e.target.value)} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Placement<select value={settings.placement} onChange={e => update('placement', e.target.value)} className="studio-input mt-2 w-full"><option value="fit">Fit whole image</option><option value="fill">Fill and crop</option></select></label></div><p className="text-xs text-slate-500">Fit preserves the full image. Fill crops its edges to occupy the page within the margins.</p></div>
      <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Image compression</h2><label className="block text-sm font-medium">Encoding<select value={settings.encoding} onChange={e => update('encoding', e.target.value)} className="studio-input mt-2 w-full"><option value="jpeg">JPEG (smaller PDFs)</option><option value="png">PNG (lossless)</option></select></label><label className="block text-sm font-medium">Resolution (DPI)<select value={settings.resolution} onChange={e => update('resolution', e.target.value)} className="studio-input mt-2 w-full"><option value="72">72</option><option value="150">150</option><option value="200">200</option><option value="300">300</option></select></label><label className="block text-sm font-medium">JPEG quality ({settings.quality}%)<input type="range" min="10" max="100" value={settings.quality} disabled={settings.encoding === 'png'} onChange={e => update('quality', e.target.value)} className="mt-4 w-full" /></label></div>
      <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Export</h2><label className="block text-sm font-medium">File name<input value={settings.filename} onChange={e => update('filename', e.target.value)} className="studio-input mt-2 w-full" /></label><label className="block text-sm font-medium">Output<select value={settings.exportMode} onChange={e => update('exportMode', e.target.value)} className="studio-input mt-2 w-full"><option value="combined">One combined PDF</option><option value="separate">Separate PDFs in ZIP</option></select></label><button type="button" onClick={exportPdf} disabled={!items.length || busy || adding} className="studio-button w-full disabled:opacity-50">{busy ? 'Creating PDFs…' : settings.exportMode === 'combined' ? 'Download PDF' : 'Download ZIP of PDFs'}</button>{busy && <div role="status" className="text-sm"><p>{progress.done} of {progress.total} images processed</p><progress value={progress.done} max={progress.total} className="mt-2 w-full" /></div>}</div></div></div>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
