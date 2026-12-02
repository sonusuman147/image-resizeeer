import { useEffect, useRef, useState } from 'react'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import { DOCUMENT_TOOLS, dimensionsFor, encodeDocument, joinDocuments, renderDocument, validateOutput } from '../utils/documentImages'

const defaults = { width: '', height: '', unit: 'px', dpi: '300', crop: 'crop', positionX: '50', positionY: '50', background: '#ffffff', grayscale: false, cleanup: false, threshold: '235', mime: 'image/jpeg', quality: '85', targetKb: '', direction: 'vertical', gap: '12', filename: 'document-ready' }
const emptyRequirements = { width: '', height: '', minKb: '', maxKb: '', format: '' }
const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

function ImagePicker({ label, onFile, image, onRemove }) {
  const input = useRef(null)
  return <div className="rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700"><label className="block text-sm font-semibold">{label}</label><input ref={input} aria-label={label} type="file" accept="image/png,image/jpeg,image/webp,image/bmp,image/gif" className="mt-2 block w-full text-sm" onChange={event => { const file = event.target.files?.[0]; if (file) onFile(file); event.target.value = '' }} />{image && <div className="mt-3 flex items-center justify-between gap-2 text-sm"><span className="truncate">{image.name} · {image.img.naturalWidth} × {image.img.naturalHeight} · {formatBytes(image.file.size)}</span><button type="button" onClick={onRemove} className="shrink-0 text-indigo-600 hover:underline dark:text-indigo-400">Remove</button></div>}</div>
}

export default function DocumentToolsPage() {
  const [active, setActive] = useState('signature')
  const [first, setFirst] = useState(null), [second, setSecond] = useState(null)
  const [values, setValues] = useState(defaults), [requirements, setRequirements] = useState(emptyRequirements)
  const [result, setResult] = useState(null), [preview, setPreview] = useState('')
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const firstRef = useRef(null), secondRef = useRef(null), previewRef = useRef(null), requestRef = useRef({ first: 0, second: 0 }), processRef = useRef(0), mounted = useRef(true)
  const join = active === 'join', compress = active === 'compress', targeted = active === 'custom' || compress
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; requestRef.current.first++; requestRef.current.second++; for (const ref of [firstRef, secondRef, previewRef]) if (ref.current) URL.revokeObjectURL(ref.current) } }, [])
  useEffect(() => { processRef.current++; setBusy(false); if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = null; setPreview(''); setResult(null) }, [first, second, values, active])
  function change(key, value) { setValues(current => ({ ...current, [key]: value })); setError('') }
  async function load(file, slot) {
    const request = ++requestRef.current[slot]
    if (file.size > 25 * 1024 * 1024) { setError('Choose an image under 25 MB.'); return }
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/bmp', 'image/gif'].includes(file.type)) { setError('Choose a PNG, JPG, WebP, BMP, or GIF image.'); return }
    try {
      const { img, url } = await loadImage(file)
      if (!mounted.current || request !== requestRef.current[slot]) { URL.revokeObjectURL(url); return }
      const ref = slot === 'first' ? firstRef : secondRef
      if (ref.current) URL.revokeObjectURL(ref.current)
      ref.current = url
      const payload = { img, file, name: file.name, url }
      if (slot === 'first') setFirst(payload); else setSecond(payload)
      setError('')
    } catch (cause) { if (mounted.current && request === requestRef.current[slot]) setError(cause.message) }
  }
  function remove(slot) { requestRef.current[slot]++; const ref = slot === 'first' ? firstRef : secondRef; if (ref.current) URL.revokeObjectURL(ref.current); ref.current = null; if (slot === 'first') setFirst(null); else setSecond(null) }
  async function process() {
    const request = ++processRef.current
    setBusy(true); setError(''); setResult(null)
    try {
      if (!first || join && !second) throw new Error(join ? 'Upload both a photo and signature.' : 'Upload an image first.')
      const size = dimensionsFor(values, first.img)
      const primary = renderDocument(first.img, values, size)
      let canvas = primary
      if (join) {
        const secondaryValues = { ...values, width: '', height: '', crop: 'fit' }
        const secondarySize = dimensionsFor(secondaryValues, second.img)
        const maxWidth = Math.max(1, Math.round(primary.width * 0.7))
        const factor = Math.min(1, maxWidth / secondarySize.width)
        const signature = renderDocument(second.img, secondaryValues, { width: Math.max(1, Math.round(secondarySize.width * factor)), height: Math.max(1, Math.round(secondarySize.height * factor)) })
        canvas = joinDocuments(primary, signature, values.direction, values.gap, values.background)
      }
      const { blob, achieved } = await encodeDocument(canvas, values.mime, values.quality, targeted ? values.targetKb : '')
      if (!mounted.current || request !== processRef.current) return
      const url = URL.createObjectURL(blob)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      previewRef.current = url; setPreview(url)
      setResult({ blob, width: canvas.width, height: canvas.height, achieved, mime: blob.type })
    } catch (cause) { if (mounted.current && request === processRef.current) setError(cause.message) }
    finally { if (mounted.current && request === processRef.current) setBusy(false) }
  }
  const checks = result ? validateOutput({ ...result, size: result.blob.size }, requirements) : []
  return <div className="space-y-6">
    <div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">Prepare student forms and online application images locally. Images and signatures stay in this browser; no files are uploaded. Check the final output against the requirements supplied by your application.</div>
    <nav aria-label="Document tools" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{DOCUMENT_TOOLS.map(tool => <button key={tool.id} type="button" onClick={() => { setActive(tool.id); setError('') }} aria-current={active === tool.id ? 'page' : undefined} className={`rounded-xl border p-3 text-left text-sm transition-colors ${active === tool.id ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-500/20 dark:text-indigo-100' : 'border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900'}`}><span className="block font-semibold">{tool.label}</span><span className="mt-1 block text-xs opacity-75">{tool.description}</span></button>)}</nav>
    <div className="grid gap-6 lg:grid-cols-5"><div className="space-y-5 lg:col-span-3"><div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">{DOCUMENT_TOOLS.find(item => item.id === active).label}</h2><ImagePicker label={join ? 'Photo' : 'Source image'} image={first} onFile={file => load(file, 'first')} onRemove={() => remove('first')} />{join && <ImagePicker label="Signature" image={second} onFile={file => load(file, 'second')} onRemove={() => remove('second')} />}</div><div className="studio-card p-5"><h2 className="mb-4 font-display text-lg font-semibold">Output preview</h2><div className="flex min-h-64 items-center justify-center rounded-xl bg-slate-100 p-4 dark:bg-slate-800">{preview ? <img src={preview} alt="Processed document preview" className="max-h-[500px] max-w-full object-contain" /> : <span className="text-sm text-slate-600 dark:text-slate-300">Process an image to preview its output</span>}</div>{result && <p className="mt-3 text-sm">{result.width} × {result.height} px · {formatBytes(result.blob.size)} · {extensions[result.mime]?.toUpperCase()}</p>}{result && !result.achieved && <p role="status" className="mt-2 text-sm text-amber-700 dark:text-amber-300">The target size cannot be reached at these dimensions and quality limits. Try smaller dimensions or a different format.</p>}</div></div>
      <div data-editing-panel className="space-y-5 lg:col-span-2"><div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Output settings</h2><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Width<input type="number" min="1" step="any" value={values.width} onChange={e => change('width', e.target.value)} className="studio-input mt-2 w-full" placeholder="Original" /></label><label className="text-sm font-medium">Height<input type="number" min="1" step="any" value={values.height} onChange={e => change('height', e.target.value)} className="studio-input mt-2 w-full" placeholder="Original" /></label></div><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Unit<select value={values.unit} onChange={e => change('unit', e.target.value)} className="studio-input mt-2 w-full"><option value="px">Pixels</option><option value="mm">Millimeters</option><option value="cm">Centimeters</option><option value="in">Inches</option></select></label><label className="text-sm font-medium">DPI<input type="number" min="72" max="600" value={values.dpi} onChange={e => change('dpi', e.target.value)} className="studio-input mt-2 w-full" /></label></div><p className="text-xs text-slate-500">DPI converts physical dimensions to pixels. Browser image exports may not embed DPI metadata.</p><label className="text-sm font-medium">Frame<select value={values.crop} onChange={e => change('crop', e.target.value)} className="studio-input mt-2 w-full"><option value="crop">Crop to fill</option><option value="fit">Fit whole image</option></select></label>{values.crop === 'crop' && <div className="grid grid-cols-2 gap-3">{[['Horizontal crop', 'positionX'], ['Vertical crop', 'positionY']].map(([label, key]) => <label key={key} className="text-sm font-medium">{label}<input type="range" min="0" max="100" value={values[key]} onChange={e => change(key, e.target.value)} className="mt-4 w-full" /></label>)}</div>}<label className="flex items-center gap-3 text-sm font-medium">Background<input type="color" value={values.background} onChange={e => change('background', e.target.value)} />{values.background}</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={values.grayscale} onChange={e => change('grayscale', e.target.checked)} />Grayscale</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={values.cleanup} onChange={e => change('cleanup', e.target.checked)} />Clean near-white background</label>{values.cleanup && <label className="block text-sm font-medium">White threshold ({values.threshold})<input type="range" min="150" max="255" value={values.threshold} onChange={e => change('threshold', e.target.value)} className="mt-3 w-full" /></label>}{join && <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Join direction<select value={values.direction} onChange={e => change('direction', e.target.value)} className="studio-input mt-2 w-full"><option value="vertical">Vertical</option><option value="horizontal">Horizontal</option></select></label><label className="text-sm font-medium">Gap (px)<input type="number" min="0" max="1000" value={values.gap} onChange={e => change('gap', e.target.value)} className="studio-input mt-2 w-full" /></label></div>}</div>
        <div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">File settings</h2><label className="block text-sm font-medium">Format<select value={values.mime} onChange={e => change('mime', e.target.value)} className="studio-input mt-2 w-full"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label><label className="block text-sm font-medium">Quality ({values.quality}%)<input type="range" min="10" max="100" value={values.quality} disabled={values.mime === 'image/png'} onChange={e => change('quality', e.target.value)} className="mt-3 w-full" /></label>{targeted && <label className="block text-sm font-medium">Target size (KB)<input type="number" min="1" max="20480" value={values.targetKb} onChange={e => change('targetKb', e.target.value)} className="studio-input mt-2 w-full" placeholder="Optional" /></label>}<label className="block text-sm font-medium">File name<input value={values.filename} onChange={e => change('filename', e.target.value)} className="studio-input mt-2 w-full" /></label><div className="flex flex-wrap gap-2"><button type="button" onClick={process} disabled={busy || !first || join && !second} className="studio-button disabled:opacity-50">{busy ? 'Processing…' : 'Process image'}</button><button type="button" disabled={!result || busy} onClick={() => downloadBlob(result.blob, `${values.filename.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '-') || 'document-ready'}.${extensions[result.mime]}`)} className="studio-button disabled:opacity-50">Download</button></div></div>
        <div className="studio-card space-y-3 p-5"><h2 className="font-display text-lg font-semibold">Application requirements</h2><p className="text-xs text-slate-500">Enter the limits from your form. Checks update against the processed output.</p><div className="grid grid-cols-2 gap-3">{[['Exact width (px)', 'width'], ['Exact height (px)', 'height'], ['Minimum KB', 'minKb'], ['Maximum KB', 'maxKb']].map(([label, key]) => <label key={key} className="text-sm font-medium">{label}<input type="number" min="1" value={requirements[key]} onChange={e => setRequirements(current => ({ ...current, [key]: e.target.value }))} className="studio-input mt-2 w-full" /></label>)}</div><label className="block text-sm font-medium">Required format<select value={requirements.format} onChange={e => setRequirements(current => ({ ...current, format: e.target.value }))} className="studio-input mt-2 w-full"><option value="">Any</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>{checks.length > 0 && <ul aria-label="Validation results" className="space-y-1 text-sm">{checks.map(check => <li key={check.label} className={check.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>{check.ok ? '✓' : '✕'} {check.label}: {check.message}</li>)}</ul>}</div>
      </div></div>{error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
