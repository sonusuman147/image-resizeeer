import { useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import WorkflowManager from '../components/WorkflowManager'
import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react'
import { BATCH_FORMATS, processBatchImage, uniqueZipName } from '../utils/batchImages'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'

const accepted = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/svg+xml'])
const initialSettings = { width: '', height: '', quality: '85', targetKb: '', format: 'image/png', prefix: '', suffix: '-processed' }
const emptyOverrides = { width: '', height: '', quality: '', targetKb: '', format: '', filename: '' }
const maxFiles = 50
const maxBytes = 200 * 1024 * 1024
let nextId = 1

export default function BatchPage() {
  const [items, setItems] = useState([])
  const [settings, setSettings] = useState(initialSettings)
  const [processing, setProcessing] = useState(false)
  const [adding, setAdding] = useState(false)
  const addingRef = useRef(false)
  const [cancelling, setCancelling] = useState(false)
  const [total, setTotal] = useState(0)
  const [completed, setCompleted] = useState(0)
  const [zipBusy, setZipBusy] = useState(false)
  const [zipProgress, setZipProgress] = useState(0)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef(null)
  const runRef = useRef(null)
  const mounted = useRef(true)
  const thumbnailUrls = useRef(new Set())
  const removedIds = useRef(new Set())

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (runRef.current) runRef.current.cancelled = true
      for (const url of thumbnailUrls.current) URL.revokeObjectURL(url)
      thumbnailUrls.current.clear()
    }
  }, [])

  async function addFiles(files) {
    if (processing || addingRef.current) return
    addingRef.current = true
    setAdding(true)
    try {
    const incoming = [...files]
    if (!incoming.length) return
    const availableCount = maxFiles - items.length
    const availableBytes = maxBytes - items.reduce((sum, item) => sum + item.file.size, 0)
    let acceptedBytes = 0
    const chosen = incoming.filter(file => {
      if (!accepted.has(file.type) || file.size > 25 * 1024 * 1024) return false
      if (acceptedBytes + file.size > availableBytes) return false
      acceptedBytes += file.size
      return true
    }).slice(0, availableCount)
    if (chosen.length !== incoming.length) setError('Some files were skipped. Use PNG, JPG, WebP, GIF, BMP, or SVG files up to 25 MB each, with at most 50 files and 200 MB total.')
    else setError('')
    for (const file of chosen) {
      if (!mounted.current) break
      const id = nextId++
      setItems(current => [...current, { id, file, thumbnail: null, width: null, height: null, status: 'loading', error: '', overrides: { ...emptyOverrides }, result: null }])
      try {
        const loaded = await loadImage(file)
        if (mounted.current && !removedIds.current.has(id)) {
          thumbnailUrls.current.add(loaded.url)
          setItems(current => current.map(item => item.id === id ? { ...item, thumbnail: loaded.url, width: loaded.img.naturalWidth, height: loaded.img.naturalHeight, status: 'ready' } : item))
        } else URL.revokeObjectURL(loaded.url)
      } catch (cause) {
        if (mounted.current) setItems(current => current.map(item => item.id === id ? { ...item, thumbnail: null, status: 'error', error: cause.message } : item))
      }
    }
    } finally {
      addingRef.current = false
      if (mounted.current) setAdding(false)
    }
  }

  function updateSettings(key, value) {
    setSettings(current => ({ ...current, [key]: value }))
    setItems(current => current.map(item => item.result ? { ...item, status: 'ready', result: null, error: '' } : item))
  }

  function updateItem(id, key, value) {
    setItems(current => current.map(item => item.id === id ? { ...item, overrides: { ...item.overrides, [key]: value }, status: item.width ? 'ready' : item.status, result: null, error: '' } : item))
  }

  function removeItem(id) {
    removedIds.current.add(id)
    const item = items.find(entry => entry.id === id)
    if (item?.thumbnail) {
      URL.revokeObjectURL(item.thumbnail)
      thumbnailUrls.current.delete(item.thumbnail)
    }
    setItems(current => current.filter(entry => entry.id !== id))
  }

  function moveItem(index, direction) {
    const other = index + direction
    if (other < 0 || other >= items.length) return
    setItems(current => {
      const updated = [...current]
      ;[updated[index], updated[other]] = [updated[other], updated[index]]
      return updated
    })
  }

  async function processAll() {
    if (processing || addingRef.current) return
    const queue = items.filter(item => item.width && item.height)
    if (!queue.length) return
    const run = { cancelled: false }
    runRef.current = run
    setProcessing(true)
    setCancelling(false)
    setTotal(queue.length)
    setCompleted(0)
    setError('')
    setItems(current => current.map(item => item.width && item.height ? { ...item, status: 'queued', result: null, error: '' } : item))
    let cursor = 0
    const worker = async () => {
      while (!run.cancelled && cursor < queue.length) {
        const item = queue[cursor++]
        setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: 'processing' } : entry))
        try {
          const result = await processBatchImage(item.file, settings, item.overrides)
          if (!run.cancelled && mounted.current) {
            setItems(current => current.map(entry => entry.id === item.id ? {
              ...entry, result, status: result.achieved ? 'done' : 'warning',
              error: result.achieved ? '' : `The ${formatBytes(Number(item.overrides.targetKb || settings.targetKb) * 1024)} target could not be reached within the quality and dimension limits.`,
            } : entry))
          }
        } catch (cause) {
          if (!run.cancelled && mounted.current) setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: 'error', error: cause.message } : entry))
        } finally {
          if (mounted.current) {
            if (run.cancelled) setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: 'cancelled' } : entry))
            setCompleted(value => value + 1)
          }
        }
      }
    }
    await Promise.all([worker(), worker()])
    if (mounted.current && runRef.current === run) {
      setProcessing(false)
      setCancelling(false)
      runRef.current = null
    }
  }

  function cancel() {
    if (!runRef.current) return
    runRef.current.cancelled = true
    setCancelling(true)
    setItems(current => current.map(item => ['queued', 'processing'].includes(item.status) ? { ...item, status: 'cancelled' } : item))
  }

  async function downloadAll() {
    const ready = items.filter(item => item.result)
    if (!ready.length || zipBusy) return
    setZipBusy(true)
    setZipProgress(0)
    setError('')
    try {
      const zip = new JSZip()
      const used = new Set()
      for (const item of ready) zip.file(uniqueZipName(item.result.name, used), item.result.blob, { compression: 'STORE' })
      const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE', streamFiles: true }, metadata => {
        if (mounted.current) setZipProgress(Math.round(metadata.percent))
      })
      if (mounted.current) downloadBlob(blob, 'pixelfit-batch.zip')
    } catch (cause) {
      if (mounted.current) setError(`Could not prepare ZIP: ${cause.message}`)
    } finally {
      if (mounted.current) setZipBusy(false)
    }
  }

  const finished = items.filter(item => item.result).length
  const progress = total ? Math.round(completed / total * 100) : 0

  return <div className="space-y-6">
    <div onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }} onDrop={event => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files) }} onPaste={event => { const files = [...(event.clipboardData?.items || [])].filter(item => item.kind === 'file').map(item => item.getAsFile()).filter(Boolean); if (files.length) { event.preventDefault(); addFiles(files) } }} role="button" tabIndex={0} onClick={() => fileInput.current?.click()} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInput.current?.click() } }} className={`studio-card cursor-pointer rounded-2xl border-2 border-dashed px-5 py-10 text-center ${dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-400/10' : ''}`}>
      <input ref={fileInput} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml" className="hidden" tabIndex={-1} onChange={event => { addFiles(event.target.files); event.target.value = '' }} />
      <p className="font-display text-lg font-semibold">Drop images, click to browse, or paste</p><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">PNG, JPG, WebP, GIF, BMP, SVG · up to 50 files and 200 MB total</p>
    </div>

    <div data-editing-panel className="studio-card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
      <h2 className="font-display text-lg font-semibold sm:col-span-2 lg:col-span-4">Settings for all images</h2>
      <label className="text-sm font-medium">Width (px)<input type="number" min="1" max="16384" step="1" placeholder="Original" value={settings.width} onChange={event => updateSettings('width', event.target.value)} disabled={processing} className="studio-input mt-2 w-full" /></label>
      <label className="text-sm font-medium">Height (px)<input type="number" min="1" max="16384" step="1" placeholder="Original" value={settings.height} onChange={event => updateSettings('height', event.target.value)} disabled={processing} className="studio-input mt-2 w-full" /></label>
      <label className="text-sm font-medium">Format<select value={settings.format} onChange={event => updateSettings('format', event.target.value)} disabled={processing} className="studio-input mt-2 w-full">{BATCH_FORMATS.map(option => <option key={option.mime} value={option.mime}>{option.label}</option>)}</select></label>
      <label className="text-sm font-medium">Quality (%)<input type="number" min="1" max="100" value={settings.quality} onChange={event => updateSettings('quality', event.target.value)} disabled={processing} className="studio-input mt-2 w-full" /></label>
      <label className="text-sm font-medium">Target size (KB)<input type="number" min="0.001" step="any" placeholder="Optional" value={settings.targetKb} onChange={event => updateSettings('targetKb', event.target.value)} disabled={processing} className="studio-input mt-2 w-full" /></label>
      <label className="text-sm font-medium">File name prefix<input value={settings.prefix} onChange={event => updateSettings('prefix', event.target.value)} disabled={processing} className="studio-input mt-2 w-full" /></label>
      <label className="text-sm font-medium">File name suffix<input value={settings.suffix} onChange={event => updateSettings('suffix', event.target.value)} disabled={processing} className="studio-input mt-2 w-full" /></label>
      <p className="text-xs text-slate-500 dark:text-slate-400 sm:col-span-2 lg:col-span-4">Leave dimensions blank to retain each image’s size. One dimension preserves aspect ratio. PNG encoding is lossless, so quality affects JPG and WebP.</p>
    </div>

    {items.length > 0 && <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={processAll} disabled={processing || adding || !items.some(item => item.width)} className="studio-button disabled:opacity-50">Process {items.filter(item => item.width).length} images</button>{adding && <span className="text-sm text-slate-500">Reading images…</span>}{processing && <button type="button" onClick={cancel} disabled={cancelling} className="studio-input">{cancelling ? 'Cancelling…' : 'Cancel'}</button>}<button type="button" onClick={downloadAll} disabled={!finished || zipBusy || processing} className="studio-input inline-flex items-center gap-2 disabled:opacity-50"><Download size={16} />{zipBusy ? `Preparing ZIP ${zipProgress}%` : `Download All as ZIP (${finished})`}</button></div>
      {(processing || total > 0) && <div aria-live="polite"><div className="mb-1 flex justify-between text-sm"><span>{cancelling ? 'Cancelling in-flight images…' : processing ? 'Processing images…' : 'Last run complete'}</span><span>{completed}/{total}</span></div><div role="progressbar" aria-label="Batch progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full bg-indigo-600 transition-[width]" style={{ width: `${progress}%` }} /></div></div>}
      <ul className="space-y-3">{items.map((item, index) => <li key={item.id} className="studio-card p-4">
        <div className="flex flex-wrap items-start gap-4"><div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">{item.thumbnail && <img src={item.thumbnail} alt="" className="h-full w-full object-contain" />}</div><div className="min-w-0 flex-1"><p className="truncate font-semibold" title={item.file.name}>{item.file.name}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.width ? `${item.width} × ${item.height} px · ` : ''}{formatBytes(item.file.size)}</p><p className="mt-1 text-xs font-medium capitalize text-indigo-600 dark:text-indigo-400">{item.status}{item.result && ` · ${formatBytes(item.result.blob.size)} · ${item.result.width} × ${item.result.height} px`}</p>{item.error && <p role="alert" className="mt-1 text-xs text-amber-700 dark:text-amber-300">{item.error}</p>}</div><div className="flex shrink-0 items-center gap-1"><button type="button" aria-label={`Move ${item.file.name} up`} onClick={() => moveItem(index, -1)} disabled={processing || index === 0} className="studio-icon-button inline-flex disabled:opacity-30"><ArrowUp size={17} /></button><button type="button" aria-label={`Move ${item.file.name} down`} onClick={() => moveItem(index, 1)} disabled={processing || index === items.length - 1} className="studio-icon-button inline-flex disabled:opacity-30"><ArrowDown size={17} /></button><button type="button" aria-label={`Remove ${item.file.name}`} onClick={() => removeItem(item.id)} disabled={processing} className="studio-icon-button inline-flex disabled:opacity-30"><Trash2 size={17} /></button></div></div>
        {item.width && <div className="mt-3 flex flex-wrap items-center gap-3"><details className="min-w-0 flex-1"><summary className="cursor-pointer text-sm font-medium text-indigo-600 dark:text-indigo-400">Individual settings</summary><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><label className="text-xs">Width override<input type="number" min="1" max="16384" placeholder="Use global" value={item.overrides.width} onChange={event => updateItem(item.id, 'width', event.target.value)} disabled={processing} className="studio-input mt-1 w-full" /></label><label className="text-xs">Height override<input type="number" min="1" max="16384" placeholder="Use global" value={item.overrides.height} onChange={event => updateItem(item.id, 'height', event.target.value)} disabled={processing} className="studio-input mt-1 w-full" /></label><label className="text-xs">Format override<select value={item.overrides.format} onChange={event => updateItem(item.id, 'format', event.target.value)} disabled={processing} className="studio-input mt-1 w-full"><option value="">Use global</option>{BATCH_FORMATS.map(option => <option key={option.mime} value={option.mime}>{option.label}</option>)}</select></label><label className="text-xs">Quality override<input type="number" min="1" max="100" placeholder="Use global" value={item.overrides.quality} onChange={event => updateItem(item.id, 'quality', event.target.value)} disabled={processing} className="studio-input mt-1 w-full" /></label><label className="text-xs">Target size override (KB)<input type="number" min="0.001" step="any" placeholder="Use global" value={item.overrides.targetKb} onChange={event => updateItem(item.id, 'targetKb', event.target.value)} disabled={processing} className="studio-input mt-1 w-full" /></label><label className="text-xs">Output file name<input value={item.overrides.filename} onChange={event => updateItem(item.id, 'filename', event.target.value)} placeholder="Use prefix and suffix" disabled={processing} className="studio-input mt-1 w-full" /></label></div></details>{item.result && <button type="button" onClick={() => downloadBlob(item.result.blob, item.result.name)} className="rounded-lg border border-indigo-600 px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">Download</button>}</div>}
      </li>)}</ul>
    </div>}
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    <details>
      <summary className="studio-card cursor-pointer p-4 font-semibold">Custom workflows and multiple jobs</summary>
      <WorkflowManager />
    </details>
  </div>
}
