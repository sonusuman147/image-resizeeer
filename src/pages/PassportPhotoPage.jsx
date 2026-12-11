import { useEffect, useMemo, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import { exportPhoto, exportSheetImage, exportSheetPdf, photoSettings, renderPhoto, sheetLayout } from '../utils/passportPhoto'

const initial = { width: '35', height: '45', unit: 'mm', dpi: '300', background: '#ffffff' }
const presets = [{ label: '35 × 45 mm', width: '35', height: '45', unit: 'mm' }, { label: '2 × 2 in', width: '2', height: '2', unit: 'in' }, { label: '35 × 35 mm', width: '35', height: '35', unit: 'mm' }, { label: '600 × 600 px', width: '600', height: '600', unit: 'px' }]
const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export default function PassportPhotoPage() {
  const [image, setImage] = useState(null)
  const [settings, setSettings] = useState(initial)
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 })
  const [zoom, setZoom] = useState(1)
  const [format, setFormat] = useState('image/jpeg')
  const [quality, setQuality] = useState(90)
  const [targetKB, setTargetKB] = useState('')
  const [paper, setPaper] = useState('A4')
  const [copies, setCopies] = useState('8')
  const [guides, setGuides] = useState(true)
  const [requirements, setRequirements] = useState('')
  const [filename, setFilename] = useState('passport-photo')
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const sourceRef = useRef(null), previewRef = useRef(null), generation = useRef(0), mounted = useRef(true)
  const dimensions = useMemo(() => { try { return photoSettings(settings) } catch { return null } }, [settings])
  const layout = useMemo(() => { try { return dimensions ? sheetLayout(dimensions.mmWidth, dimensions.mmHeight, paper, copies) : null } catch { return null } }, [dimensions, paper, copies])

  useEffect(() => { mounted.current = true; return () => {
    mounted.current = false; generation.current++
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
  } }, [])

  useEffect(() => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = null; setPreviewUrl('')
    if (!image || !dimensions) return
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const canvas = renderPhoto(image, settings, position, zoom, 700)
        const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Preview failed.')), 'image/png'))
        if (cancelled) return
        const url = URL.createObjectURL(blob); previewRef.current = url; setPreviewUrl(url)
      } catch (cause) { if (!cancelled) setError(cause.message) }
    }, 120)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [image, dimensions, settings, position, zoom])

  async function handleFile(file, uploadError) {
    if (uploadError) { setError(uploadError); return }
    const request = ++generation.current
    try {
      const { img, url } = await loadImage(file)
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(url); return }
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      sourceRef.current = url; setImage(img)
      setFilename(`${file.name.replace(/\.[^.]+$/, '')}-passport`); setPosition({ x: 0.5, y: 0.5 }); setZoom(1); setError(''); setNotice('')
    } catch (cause) { if (mounted.current && request === generation.current) setError(cause.message) }
  }

  function update(key, value) { setSettings(current => ({ ...current, [key]: value })); setError(''); setNotice('') }
  function reset() { setSettings(initial); setPosition({ x: 0.5, y: 0.5 }); setZoom(1); setFormat('image/jpeg'); setQuality(90); setTargetKB(''); setPaper('A4'); setCopies('8'); setError(''); setNotice('') }
  function autoFrame() { setPosition({ x: 0.5, y: 0.42 }); setZoom(1.15); setNotice('Face framing uses a centered portrait-safe guide. Check the preview and adjust manually.') }
  async function save(kind) {
    setError(''); setNotice(''); setBusy(true)
    try {
      if (!image) throw new Error('Upload a photo first.')
      const dims = photoSettings(settings)
      const canvas = renderPhoto(image, settings, position, zoom)
      const name = filename.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '-') || 'passport-photo'
      if (kind === 'photo') {
        const result = await exportPhoto(canvas, format, Number(quality) / 100, targetKB)
        if (!mounted.current) return
        downloadBlob(result.blob, `${name}.${ext[format]}`)
        setNotice(result.achieved ? `Photo saved (${formatBytes(result.blob.size)}).` : `Closest result is ${formatBytes(result.blob.size)}. The target size cannot be reached at these dimensions without reducing resolution.`)
      } else if (kind === 'sheet') {
        const blob = await exportSheetImage(canvas, dims, paper, Number(copies), Number(settings.dpi))
        if (mounted.current) downloadBlob(blob, `${name}-sheet.png`)
      } else {
        const blob = await exportSheetPdf(canvas, dims, paper, Number(copies))
        if (mounted.current) downloadBlob(blob, `${name}-sheet.pdf`)
      }
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { if (mounted.current) setBusy(false) }
  }

  return <div className="space-y-6">
    <div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300"><strong>Check your application requirements.</strong> Enter the dimensions, background, resolution and file size specified by your issuing authority. This tool prepares photos to your settings; it does not certify acceptance.</div>
    {!image ? <UploadZone onFile={handleFile} error={error} /> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <div className="studio-card p-5"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Photo preview</h2><span className="text-xs text-slate-500">{dimensions ? `${dimensions.pxWidth} × ${dimensions.pxHeight} px` : 'Invalid dimensions'}</span></div><div className="relative flex min-h-80 items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-5 dark:bg-slate-800">{previewUrl ? <img src={previewUrl} alt="Preview of cropped passport photo" className="max-h-[440px] max-w-full object-contain shadow-lg" /> : <span className="text-sm text-slate-600 dark:text-slate-300">Enter valid dimensions to preview</span>}{guides && previewUrl && <div aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-[45%] border-2 border-dashed border-indigo-400/80" />}</div><p className="mt-3 text-sm text-slate-500">Source: {image.naturalWidth} × {image.naturalHeight} px. Keep the face centered within the guide and verify the issuing authority’s rules.</p></div>
        <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Crop and position</h2><div className="grid gap-4 sm:grid-cols-3">{[['Horizontal position', 'x'], ['Vertical position', 'y']].map(([label, axis]) => <label key={axis} className="text-sm font-medium">{label}<input type="range" min="0" max="100" value={Math.round(position[axis] * 100)} onChange={event => setPosition(current => ({ ...current, [axis]: Number(event.target.value) / 100 }))} className="mt-4 w-full" /><span className="text-xs text-slate-500">{Math.round(position[axis] * 100)}%</span></label>)}<label className="text-sm font-medium">Zoom<input type="range" min="1" max="5" step="0.01" value={zoom} onChange={event => setZoom(Number(event.target.value))} className="mt-4 w-full" /><span className="text-xs text-slate-500">{Math.round(zoom * 100)}%</span></label></div></div>
        <button type="button" onClick={() => { generation.current++; if (sourceRef.current) URL.revokeObjectURL(sourceRef.current); sourceRef.current = null; setImage(null); setError('') }} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Choose another photo</button>
      </div>
      <div data-editing-panel className="space-y-5 lg:col-span-2">
        <div className="studio-card space-y-4 p-5"><div className="flex justify-between"><h2 className="font-display text-lg font-semibold">Photo requirements</h2><button type="button" onClick={reset} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Reset</button></div><div className="flex flex-wrap gap-2">{presets.map(preset => <button key={preset.label} type="button" onClick={() => setSettings(current => ({ ...current, ...preset }))} className="studio-input text-xs">{preset.label}</button>)}</div><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Width<input className="studio-input mt-2 w-full" type="number" min="0.01" step="any" value={settings.width} onChange={event => update('width', event.target.value)} /></label><label className="text-sm font-medium">Height<input className="studio-input mt-2 w-full" type="number" min="0.01" step="any" value={settings.height} onChange={event => update('height', event.target.value)} /></label></div><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Unit<select className="studio-input mt-2 w-full" value={settings.unit} onChange={event => update('unit', event.target.value)}><option value="px">Pixels</option><option value="mm">Millimeters</option><option value="cm">Centimeters</option><option value="in">Inches</option></select></label><label className="text-sm font-medium">DPI<input className="studio-input mt-2 w-full" type="number" min="72" max="600" value={settings.dpi} onChange={event => update('dpi', event.target.value)} /></label></div><p className="text-xs text-slate-500">Aspect ratio follows the width and height you enter. The source is cropped to fit.</p><div className="grid grid-cols-[1fr_auto] items-end gap-2"><label className="text-sm font-medium">Background<select className="studio-input mt-2 w-full" value={settings.background} onChange={event => update('background', event.target.value)}><option value="#ffffff">White</option><option value="#dbeafe">Blue</option><option value="#000000">Custom color</option></select></label>{settings.background === '#000000' && <input type="color" value={settings.background} onChange={event => update('background', event.target.value)} aria-label="Custom background color" />}</div><div className="flex flex-wrap gap-3 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={guides} onChange={event => setGuides(event.target.checked)} />Show face guide</label><button type="button" onClick={autoFrame} className="text-indigo-600 hover:underline dark:text-indigo-400">Auto-frame portrait</button></div><label className="block text-sm font-medium">Application requirements (your notes)<textarea className="studio-input mt-2 w-full" rows="3" maxLength="2000" value={requirements} onChange={event => setRequirements(event.target.value)} placeholder="For example: 35 × 45 mm, white background, JPG under 200 KB" /></label></div>
        <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Export photo</h2><label className="block text-sm font-medium">File name<input className="studio-input mt-2 w-full" value={filename} onChange={event => setFilename(event.target.value)} /></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Format<select className="studio-input mt-2 w-full" value={format} onChange={event => { setFormat(event.target.value); setTargetKB('') }}><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label><label className="text-sm font-medium">Quality {quality}%<input type="range" min="10" max="100" value={quality} disabled={format === 'image/png'} onChange={event => setQuality(Number(event.target.value))} className="mt-4 w-full" /></label></div><label className="block text-sm font-medium">Target size (KB, optional)<input className="studio-input mt-2 w-full" type="number" min="1" max="20000" step="1" disabled={format === 'image/png'} value={targetKB} onChange={event => setTargetKB(event.target.value)} /></label><button type="button" onClick={() => save('photo')} disabled={busy || !dimensions} className="studio-button w-full disabled:opacity-50">Download photo</button></div>
        <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Printable sheet</h2><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Paper<select className="studio-input mt-2 w-full" value={paper} onChange={event => setPaper(event.target.value)}><option>A4</option><option>A5</option><option>Letter</option><option>4 × 6 in</option></select></label><label className="text-sm font-medium">Copies<input className="studio-input mt-2 w-full" type="number" min="1" max="100" value={copies} onChange={event => setCopies(event.target.value)} /></label></div><p className="text-sm text-slate-500">{layout ? `${layout.columns} × ${layout.rows} photos per page · ${layout.pages} page${layout.pages === 1 ? '' : 's'} · 2 mm gaps · 5 mm margins` : 'The photo must fit the selected paper and copy count.'}</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => save('sheet')} disabled={busy || !layout || layout.pages > 1} className="studio-button disabled:opacity-50">Download PNG sheet</button><button type="button" onClick={() => save('pdf')} disabled={busy || !layout} className="studio-button disabled:opacity-50">Download PDF</button></div>{layout?.pages > 1 && <p className="text-xs text-slate-500">Use PDF for multiple pages.</p>}</div>
      </div>
    </div>}
    {busy && <p role="status" className="text-sm">Preparing export…</p>}
    {notice && <p role="status" className="rounded-xl bg-indigo-50 p-4 text-sm text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{notice}</p>}
    {error && image && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
