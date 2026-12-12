import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Crop, Download, ImagePlus, PanelLeftClose, PanelRightClose, RotateCcw } from 'lucide-react'
import { cropScreenshot, captureScreen } from '../utils/screenshotCapture'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'

const tabs = [
  { name: 'Capture', description: 'Import an image, paste it, or choose a screen, window, or tab to capture.' },
  { name: 'Adjust', path: '/photo-editor', description: 'Open brightness, contrast, and color controls.' },
  { name: 'Draw', path: '/watermark', description: 'Add a text or logo mark to your screenshot.' },
  { name: 'Shapes', path: '/collage', description: 'Arrange images in a custom layout.' },
  { name: 'Text', path: '/watermark', description: 'Place text over an image.' },
  { name: 'Removal', path: '/background-remover', description: 'Use a manual mask or remove a portrait background.' },
  { name: 'Effects', path: '/photo-editor', description: 'Apply photo adjustments and presets.' },
  { name: 'AI', path: '/background-remover', description: 'Open on-device portrait segmentation.' },
  { name: 'Layers', path: '/collage', description: 'Arrange multiple images in a custom layout.' },
]

export default function ScreenshotEditorPage() {
  const [file, setFile] = useState(null)
  const [image, setImage] = useState(null)
  const [url, setUrl] = useState('')
  const [tab, setTab] = useState('Capture')
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const [selecting, setSelecting] = useState(false)
  const [region, setRegion] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const source = useRef(null)
  const request = useRef(0)
  const start = useRef(null)
  const imageRef = useRef(null)
  useEffect(() => () => { request.current++; if (source.current) URL.revokeObjectURL(source.current) }, [])

  async function importFile(nextFile) {
    if (!nextFile) return
    const id = ++request.current
    setBusy(true); setError('')
    try {
      const loaded = await loadImage(nextFile)
      if (id !== request.current) { URL.revokeObjectURL(loaded.url); return }
      if (source.current) URL.revokeObjectURL(source.current)
      source.current = loaded.url
      setFile(nextFile); setImage(loaded.img); setUrl(loaded.url); setRegion(null); setSelecting(false)
    } catch (cause) { if (id === request.current) setError(cause.message) }
    finally { if (id === request.current) setBusy(false) }
  }

  async function capture() {
    setBusy(true); setError('')
    try { await importFile(await captureScreen()) }
    catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }

  function relative(event) {
    const bounds = imageRef.current.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)), y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)) }
  }
  function begin(event) {
    if (!selecting) return
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = relative(event)
    setRegion({ ...start.current, width: 0, height: 0 })
  }
  function move(event) {
    if (!start.current) return
    const point = relative(event)
    setRegion({ x: Math.min(start.current.x, point.x), y: Math.min(start.current.y, point.y), width: Math.abs(point.x - start.current.x), height: Math.abs(point.y - start.current.y) })
  }
  function finish() { start.current = null }
  async function applyCrop() {
    if (!region || !file) return
    setBusy(true); setError('')
    try { await importFile(await cropScreenshot(file, region)) }
    catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }
  function paste(event) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
    const item = [...(event.clipboardData?.items || [])].find(entry => entry.type.startsWith('image/'))
    if (item) { event.preventDefault(); void importFile(item.getAsFile()) }
  }
  const active = tabs.find(item => item.name === tab)
  return <div onPaste={paste} className="space-y-4" aria-label="Screenshot editor workspace">
    <nav aria-label="Screenshot editor actions" className="studio-card flex flex-wrap items-center gap-2 p-3">
      <button type="button" className="studio-button inline-flex items-center gap-2" onClick={capture} disabled={busy}><Camera size={17} aria-hidden="true" />New screenshot</button>
      <label className="studio-input inline-flex cursor-pointer items-center gap-2 text-sm"><ImagePlus size={17} aria-hidden="true" />{file ? 'Replace image' : 'Import image'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" className="sr-only" onChange={event => { void importFile(event.target.files?.[0]); event.target.value = '' }} /></label>
      <button type="button" className="studio-input inline-flex items-center gap-2 text-sm" onClick={() => setLeftOpen(!leftOpen)} aria-expanded={leftOpen}><PanelLeftClose size={17} aria-hidden="true" />Tools</button>
      <button type="button" className="studio-input inline-flex items-center gap-2 text-sm" onClick={() => setRightOpen(!rightOpen)} aria-expanded={rightOpen}><PanelRightClose size={17} aria-hidden="true" />Properties</button>
      {file && <button type="button" className="studio-input ml-auto inline-flex items-center gap-2 text-sm" onClick={() => downloadBlob(file, file.name)}><Download size={17} aria-hidden="true" />Download</button>}
    </nav>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,15rem)]">
      {leftOpen && <nav aria-label="Editor tools" className="studio-card flex gap-2 overflow-x-auto p-3 lg:flex-col">{tabs.map(item => <button key={item.name} type="button" aria-current={tab === item.name ? 'page' : undefined} onClick={() => setTab(item.name)} className={`shrink-0 rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors ${tab === item.name ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>{item.name}</button>)}</nav>}
      <div className="studio-card min-w-0 space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-lg font-semibold">{active.name}</h2><p className="text-sm text-slate-500 dark:text-slate-300">{active.description}</p></div>{file && <span className="text-xs text-slate-500">{image.naturalWidth} × {image.naturalHeight}px</span>}</div>
        {active.path && <Link to={active.path} className="studio-button inline-flex">Open {active.name} tool</Link>}
        <div className="flex min-h-72 items-center justify-center overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-4 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]"
          onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void importFile(event.dataTransfer.files?.[0]) }}>
          {file ? <div className="relative max-w-full touch-none" ref={imageRef} onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}>
            <img src={url} alt="Imported screenshot" draggable={false} className="block max-h-[65vh] max-w-full select-none object-contain" />
            {region && <div aria-hidden="true" className="pointer-events-none absolute border-2 border-indigo-500 bg-indigo-500/20" style={{ left: `${region.x * 100}%`, top: `${region.y * 100}%`, width: `${region.width * 100}%`, height: `${region.height * 100}%` }} />}
          </div> : <div className="text-center text-sm text-slate-600 dark:text-slate-300"><ImagePlus className="mx-auto mb-3" aria-hidden="true" /><p>Import, drop, or paste an image, or capture your screen with permission.</p></div>}
        </div>
        {file && <div className="flex flex-wrap gap-2"><button type="button" className="studio-input inline-flex items-center gap-2 text-sm" onClick={() => { setSelecting(!selecting); setRegion(null) }}><Crop size={16} aria-hidden="true" />{selecting ? 'Cancel region' : 'Select region'}</button>{region?.width > 0 && region?.height > 0 && <button type="button" className="studio-button" onClick={applyCrop} disabled={busy}>Crop to region</button>}<button type="button" className="studio-input inline-flex items-center gap-2 text-sm" onClick={() => { setSelecting(false); setRegion(null) }}><RotateCcw size={16} aria-hidden="true" />Clear selection</button></div>}
      </div>
      {rightOpen && <aside aria-label="Image properties" className="studio-card space-y-4 p-4"><h2 className="font-display text-lg font-semibold">Properties</h2>{file ? <dl className="space-y-3 break-all text-sm"><div><dt className="text-slate-500">Name</dt><dd>{file.name}</dd></div><div><dt className="text-slate-500">Dimensions</dt><dd>{image.naturalWidth} × {image.naturalHeight} pixels</dd></div><div><dt className="text-slate-500">Format</dt><dd>{file.type || 'Unknown'}</dd></div><div><dt className="text-slate-500">Size</dt><dd>{formatBytes(file.size)}</dd></div></dl> : <p className="text-sm text-slate-500">Image details appear after import.</p>}<p className="text-xs text-slate-500">Capture is requested only when you choose New screenshot. The browser lets you choose a screen, window, or tab.</p></aside>}
    </div>
    {busy && <p role="status" className="text-sm">Preparing screenshot…</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
