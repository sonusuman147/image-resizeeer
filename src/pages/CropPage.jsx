import { useEffect, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import CropStage from '../components/CropStage'
import { cropDimensions, exportCrop, initialCrop, renderCrop, clamp } from '../utils/cropImage'
import { downloadBlob, loadImage } from '../utils/resizeImage'

const fixedRatios = { '1': 1, '4/3': 4 / 3, '16/9': 16 / 9, '9/16': 9 / 16, passport: 35 / 45 }

const ratios = [
  { label: 'Freeform', value: 'free' },
  { label: '1:1', value: '1' },
  { label: '4:3', value: '4/3' },
  { label: '16:9', value: '16/9' },
  { label: '9:16', value: '9/16' },
  { label: 'Passport 35:45', value: 'passport' },
  { label: 'Custom', value: 'custom' },
]

export default function CropPage() {
  const [image, setImage] = useState(null)
  const [imageUrl, setImageUrl] = useState(null)
  const [crop, setCrop] = useState(null)
  const [cropHistory, setCropHistory] = useState({ past: [], future: [] })
  const [ratioChoice, setRatioChoice] = useState('free')
  const [customWidth, setCustomWidth] = useState('3')
  const [customHeight, setCustomHeight] = useState('2')
  const [circular, setCircular] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [format, setFormat] = useState('image/png')
  const [filename, setFilename] = useState('cropped-image')
  const [previewUrl, setPreviewUrl] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sourceRef = useRef(null)
  const previewRef = useRef(null)
  const generation = useRef(0)
  const mounted = useRef(true)
  const ratio = circular ? 1 : ratioChoice === 'custom' ? Number(customWidth) / Number(customHeight) : ratioChoice === 'free' ? null : fixedRatios[ratioChoice]
  const validRatio = ratio === null || Number.isFinite(ratio) && ratio > 0 && ratio <= 100
  const dimensions = image && crop ? cropDimensions(image, crop, zoom) : null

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
    if (!image || !crop || !validRatio) return
    let cancelled = false
    const timer = setTimeout(() => {
      try {
        const canvas = renderCrop({ image, crop, zoom, pan, circular, mimeType: format, previewMax: 800 })
        canvas.toBlob(blob => {
          if (!blob || cancelled) return
          const url = URL.createObjectURL(blob)
          if (previewRef.current) URL.revokeObjectURL(previewRef.current)
          previewRef.current = url
          setPreviewUrl(url)
        }, format)
      } catch (cause) {
        if (!cancelled) setError(cause.message)
      }
    }, 180)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [image, crop, zoom, pan, circular, format, validRatio])

  async function handleFile(file, uploadError) {
    if (uploadError) { setError(uploadError); return }
    const request = ++generation.current
    try {
      const { img, url } = await loadImage(file)
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(url); return }
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      sourceRef.current = url
      setImage(img)
      setImageUrl(url)
      setFilename(file.name.replace(/\.[^/.]+$/, '') + '-cropped')
      setCrop(initialCrop(img.naturalWidth, img.naturalHeight))
      setCropHistory({ past: [], future: [] })
      setError('')
    } catch (cause) {
      if (mounted.current && request === generation.current) setError(cause.message)
    }
  }

  function changeCrop(next) {
    setCrop(current => {
      if (!current || Object.keys(next).every(key => next[key] === current[key])) return current
      setCropHistory(history => ({ past: [...history.past.slice(-29), current], future: [] }))
      return next
    })
  }

  function undoCrop() {
    if (!cropHistory.past.length) return
    setCrop(cropHistory.past.at(-1))
    setCropHistory(current => ({ past: current.past.slice(0, -1), future: [crop, ...current.future] }))
  }

  function redoCrop() {
    if (!cropHistory.future.length) return
    setCrop(cropHistory.future[0])
    setCropHistory(current => ({ past: [...current.past, crop], future: current.future.slice(1) }))
  }

  function changeRatio(value, circle = circular) {
    setRatioChoice(value)
    if (image) {
      const nextRatio = circle ? 1 : value === 'free' ? null : value === 'custom' ? Number(customWidth) / Number(customHeight) : fixedRatios[value]
      if (Number.isFinite(nextRatio) || nextRatio === null) changeCrop(initialCrop(image.naturalWidth, image.naturalHeight, nextRatio))
    }
  }

  function reset() {
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setCircular(false)
    setRatioChoice('free')
    setCustomWidth('3')
    setCustomHeight('2')
    setFormat('image/png')
    changeCrop(initialCrop(image.naturalWidth, image.naturalHeight))
    setError('')
  }

  async function download() {
    if (!image || !crop || !validRatio) return
    setBusy(true)
    setError('')
    try {
      const blob = await exportCrop({ image, crop, zoom, pan, circular, mimeType: format })
      if (mounted.current) downloadBlob(blob, `${filename.trim() || 'cropped-image'}.${format === 'image/webp' ? 'webp' : format === 'image/jpeg' ? 'jpg' : 'png'}`)
    } catch (cause) {
      if (mounted.current) setError(cause.message)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  function removeImage() {
    generation.current++
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
    sourceRef.current = null
    setImage(null)
    setImageUrl(null)
    setCrop(null)
  }

  return <div className="space-y-6">
    {!image ? <UploadZone onFile={handleFile} error={error} /> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <CropStage image={image} imageUrl={imageUrl} crop={crop} onCropChange={changeCrop} ratio={validRatio ? ratio : null} zoom={zoom} onZoomChange={value => { setZoom(value); const edge = (value - 1) / 2; setPan(current => ({ x: clamp(current.x, -edge, edge), y: clamp(current.y, -edge, edge) })) }} pan={pan} onPanChange={setPan} circular={circular} />
        <div className="studio-card flex flex-wrap items-center justify-between gap-3 p-4 text-sm"><span>Original <strong className="font-mono">{image.naturalWidth} × {image.naturalHeight} px</strong></span><span>Output <strong className="font-mono">{dimensions.width} × {dimensions.height} px</strong></span></div>
        <button type="button" onClick={removeImage} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Choose a different image</button>
      </div>
      <div data-editing-panel className="space-y-5 lg:col-span-2">
        <div className="studio-card space-y-5 p-5">
          <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Crop settings</h2><button type="button" onClick={reset} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Reset</button></div>
          <div className="flex gap-2"><button type="button" onClick={undoCrop} disabled={!cropHistory.past.length} className="studio-input text-sm disabled:opacity-40">Undo</button><button type="button" onClick={redoCrop} disabled={!cropHistory.future.length} className="studio-input text-sm disabled:opacity-40">Redo</button></div>
          <label className="block text-sm font-medium">Aspect ratio<select value={ratioChoice} onChange={event => changeRatio(event.target.value)} disabled={circular} className="studio-input mt-2 w-full">{ratios.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          {ratioChoice === 'custom' && !circular && <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Ratio width<input type="number" min="0.01" step="any" value={customWidth} onChange={event => { setCustomWidth(event.target.value); const next = Number(event.target.value) / Number(customHeight); if (Number.isFinite(next) && next > 0 && next <= 100) changeCrop(initialCrop(image.naturalWidth, image.naturalHeight, next)) }} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Ratio height<input type="number" min="0.01" step="any" value={customHeight} onChange={event => { setCustomHeight(event.target.value); const next = Number(customWidth) / Number(event.target.value); if (Number.isFinite(next) && next > 0 && next <= 100) changeCrop(initialCrop(image.naturalWidth, image.naturalHeight, next)) }} className="studio-input mt-2 w-full" /></label></div>}
          <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Crop width (px)<input type="number" min="1" max={image.naturalWidth} value={dimensions.width} onChange={event => { const width = Number(event.target.value); if (!Number.isSafeInteger(width) || width < 1 || width > image.naturalWidth) return; const fraction = width * zoom / image.naturalWidth; if (fraction > 1) return; changeCrop({ ...crop, x: clamp(crop.x + (crop.width - fraction) / 2, 0, 1 - fraction), width: fraction }) }} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Crop height (px)<input type="number" min="1" max={image.naturalHeight} value={dimensions.height} onChange={event => { const height = Number(event.target.value); if (!Number.isSafeInteger(height) || height < 1 || height > image.naturalHeight) return; const fraction = height * zoom / image.naturalHeight; if (fraction > 1) return; changeCrop({ ...crop, y: clamp(crop.y + (crop.height - fraction) / 2, 0, 1 - fraction), height: fraction }) }} className="studio-input mt-2 w-full" /></label></div>
          {!validRatio && <p role="alert" className="text-sm text-rose-600">Enter a valid custom ratio.</p>}
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={circular} onChange={event => { const next = event.target.checked; setCircular(next); if (next) { changeCrop(initialCrop(image.naturalWidth, image.naturalHeight, 1)); setFormat('image/png') } else changeRatio(ratioChoice, false) }} />Circular crop</label>
          <label className="block text-sm font-medium">Zoom <span className="float-right font-mono">{Math.round(zoom * 100)}%</span><input type="range" min="1" max="5" step="0.01" value={zoom} onChange={event => { const next = Number(event.target.value); setZoom(next); const edge = (next - 1) / 2; setPan(current => ({ x: clamp(current.x, -edge, edge), y: clamp(current.y, -edge, edge) })) }} className="mt-3 w-full" /></label>
          <label className="block text-sm font-medium">Export format<select value={format} onChange={event => setFormat(event.target.value)} className="studio-input mt-2 w-full"><option value="image/png">PNG</option><option value="image/webp">WebP</option>{!circular && <option value="image/jpeg">JPG</option>}</select></label>
          <label className="block text-sm font-medium">File name<input value={filename} onChange={event => setFilename(event.target.value)} className="studio-input mt-2 w-full" /></label>
          <button type="button" onClick={download} disabled={busy || !validRatio} className="studio-button w-full disabled:opacity-50">{busy ? 'Preparing…' : 'Download crop'}</button>
        </div>
        <div className="studio-card p-4"><h2 className="mb-3 text-sm font-semibold">Preview</h2><div className="flex min-h-40 items-center justify-center rounded-lg bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-3 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]">{previewUrl ? <img src={previewUrl} alt="Cropped output preview" className="max-h-72 max-w-full object-contain" /> : <p className="text-sm text-slate-500">Preparing preview…</p>}</div></div>
      </div>
    </div>}
    {error && image && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
