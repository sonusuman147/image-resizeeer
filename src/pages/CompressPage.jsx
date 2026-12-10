import { useEffect, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import PreviewCompare from '../components/PreviewCompare'
import { compressImage, OUTPUT_FORMATS } from '../utils/compressImage'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'

const presets = [50, 100, 200, 500, 1024]

export default function CompressPage() {
  const [file, setFile] = useState(null)
  const [image, setImage] = useState(null)
  const [originalUrl, setOriginalUrl] = useState(null)
  const [output, setOutput] = useState(null)
  const [format, setFormat] = useState(OUTPUT_FORMATS[0])
  const [strategy, setStrategy] = useState('target')
  const [quality, setQuality] = useState(85)
  const [targetValue, setTargetValue] = useState('100')
  const [targetUnit, setTargetUnit] = useState('KB')
  const [minQuality, setMinQuality] = useState(40)
  const [reduceDimensions, setReduceDimensions] = useState(true)
  const [minDimensionPercent, setMinDimensionPercent] = useState(50)
  const [filename, setFilename] = useState('compressed-image')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const generation = useRef(0)
  const sourceUrl = useRef(null)
  const outputUrl = useRef(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      generation.current++
      if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current)
      if (outputUrl.current) URL.revokeObjectURL(outputUrl.current)
    }
  }, [])

  function clearOutput() {
    generation.current++
    if (outputUrl.current) URL.revokeObjectURL(outputUrl.current)
    outputUrl.current = null
    setOutput(null)
    setMessage('')
    setBusy(false)
  }

  async function handleFile(nextFile, error) {
    if (error) { setMessage(error); return }
    const request = ++generation.current
    try {
      const loaded = await loadImage(nextFile)
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(loaded.url); return }
      if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current)
      clearOutput()
      sourceUrl.current = loaded.url
      setOriginalUrl(loaded.url)
      setImage(loaded.img)
      setFile(nextFile)
      setFilename(nextFile.name.replace(/\.[^/.]+$/, '') + '-compressed')
      setFormat(OUTPUT_FORMATS.find(item => item.mime === nextFile.type) || OUTPUT_FORMATS[0])
    } catch (cause) {
      if (mounted.current && request === generation.current) setMessage(cause.message)
    }
  }

  const targetBytes = Number(targetValue) * (targetUnit === 'MB' ? 1024 * 1024 : 1024)
  const estimatedBytes = file && strategy === 'quality' ? Math.round(file.size * (Number(quality) / 100)) : targetBytes
  const validTarget = Number.isFinite(targetBytes) && targetBytes >= 1 && targetBytes <= 100 * 1024 * 1024

  async function handleCompress() {
    if (!image || (strategy === 'target' && !validTarget)) return
    const request = ++generation.current
    setBusy(true)
    setMessage('')
    try {
      const result = await compressImage({
        img: image,
        mime: format.mime,
        quality: Number(quality) / 100,
        targetBytes: strategy === 'target' ? targetBytes : undefined,
        minQuality: Math.min(Number(minQuality), Number(quality)) / 100,
        maxQuality: Number(quality) / 100,
        reduceDimensions,
        minScale: Number(minDimensionPercent) / 100,
      })
      if (!mounted.current || request !== generation.current) return
      if (outputUrl.current) URL.revokeObjectURL(outputUrl.current)
      const url = URL.createObjectURL(result.blob)
      outputUrl.current = url
      setOutput({ ...result, url, format })
      if (!result.achieved) {
        const limits = format.mime === 'image/png'
          ? 'PNG has lossless encoding, so the quality setting cannot reduce its size.'
          : `The minimum quality is ${minQuality}%.`
        setMessage(`The target could not be reached. The smallest result within your settings is ${formatBytes(result.blob.size)}. ${limits} ${reduceDimensions ? `The minimum dimension scale is ${minDimensionPercent}%.` : 'Enable dimension reduction for smaller output.'}`)
      }
    } catch (cause) {
      if (mounted.current && request === generation.current) setMessage(cause.message)
    } finally {
      if (mounted.current && request === generation.current) setBusy(false)
    }
  }

  function resetFile() {
    clearOutput()
    if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current)
    sourceUrl.current = null
    setFile(null)
    setImage(null)
    setOriginalUrl(null)
  }

  return <div className="space-y-6">
    {!image ? <><UploadZone onFile={handleFile} error={message} /></> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <PreviewCompare originalUrl={originalUrl} resizedUrl={output?.url || originalUrl} originalDims={{ width: image.naturalWidth, height: image.naturalHeight }} resizedDims={output ? { width: output.width, height: output.height } : { width: image.naturalWidth, height: image.naturalHeight }} originalSize={file.size} editedSize={output?.blob.size} busy={busy} />
        <div className="studio-card grid grid-cols-2 gap-4 p-5 text-sm">
          <div><p className="text-slate-500 dark:text-slate-400">Original</p><p className="mt-1 font-semibold">{formatBytes(file.size)}</p><p className="mt-1 font-mono text-xs">{image.naturalWidth} × {image.naturalHeight} px</p></div>
          <div><p className="text-slate-500 dark:text-slate-400">Compressed</p><p className="mt-1 font-semibold">{output ? formatBytes(output.blob.size) : '—'}</p><p className="mt-1 font-mono text-xs">{output ? `${output.width} × ${output.height} px` : '—'}</p></div>
          {output && <p className="col-span-2 border-t border-slate-200 pt-3 font-medium dark:border-slate-700">{file.size > output.blob.size ? `${((1 - output.blob.size / file.size) * 100).toFixed(1)}% smaller` : `${((output.blob.size / file.size - 1) * 100).toFixed(1)}% larger`}</p>}
        </div>
        <button type="button" onClick={resetFile} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Choose a different image</button>
      </div>
      <div data-editing-panel className="studio-card space-y-5 p-5 lg:col-span-2">
        <fieldset><legend className="mb-2 text-sm font-semibold">Compression method</legend><div className="flex gap-4 text-sm"><label className="flex items-center gap-2"><input type="radio" name="strategy" checked={strategy === 'target'} onChange={() => { clearOutput(); setStrategy('target') }} />Target size</label><label className="flex items-center gap-2"><input type="radio" name="strategy" checked={strategy === 'quality'} onChange={() => { clearOutput(); setStrategy('quality') }} />Quality</label></div></fieldset>
        {strategy === 'target' ? <>
          <label className="block text-sm font-medium">Target file size<div className="mt-2 flex gap-2"><input type="number" min="0.001" max={targetUnit === 'MB' ? '100' : '102400'} step="any" value={targetValue} onChange={event => { clearOutput(); setTargetValue(event.target.value) }} className="studio-input min-w-0 flex-1" /><select aria-label="Target size unit" value={targetUnit} onChange={event => { clearOutput(); setTargetUnit(event.target.value) }} className="studio-input"><option>KB</option><option>MB</option></select></div></label>
          <div><p className="mb-2 text-sm font-medium">Quick targets</p><div className="flex flex-wrap gap-2">{presets.map(kb => <button key={kb} type="button" onClick={() => { clearOutput(); setTargetValue(String(kb)); setTargetUnit('KB') }} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-indigo-500 dark:border-slate-700">{kb === 1024 ? '1 MB' : `${kb} KB`}</button>)}</div></div>
          {format.mime !== 'image/png' && <label className="block text-sm font-medium">Minimum quality <span className="float-right">{minQuality}%</span><input type="range" min="1" max="100" value={minQuality} onChange={event => { clearOutput(); setMinQuality(event.target.value) }} className="mt-3 w-full" /></label>}
          {format.mime === 'image/png' && <p className="text-xs text-slate-500 dark:text-slate-400">PNG compression is lossless. Reducing dimensions can help reach a smaller size.</p>}
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={reduceDimensions} onChange={event => { clearOutput(); setReduceDimensions(event.target.checked) }} />Allow dimension reduction</label>
          {reduceDimensions && <label className="block text-sm font-medium">Minimum dimensions <span className="float-right">{minDimensionPercent}%</span><input type="range" min="10" max="100" value={minDimensionPercent} onChange={event => { clearOutput(); setMinDimensionPercent(event.target.value) }} className="mt-3 w-full" /></label>}
        </> : <label className="block text-sm font-medium">Quality <span className="float-right">{quality}%</span><input type="range" min="1" max="100" value={quality} onChange={event => { clearOutput(); setQuality(event.target.value) }} className="mt-3 w-full" /></label>}
        <p className="text-xs text-slate-600 dark:text-slate-300">{strategy === 'target' ? 'Target ceiling' : 'Rough estimate'}: {formatBytes(estimatedBytes)}. Actual output size appears after compression.</p>
        <label className="block text-sm font-medium">Download format<select value={format.mime} onChange={event => { clearOutput(); setFormat(OUTPUT_FORMATS.find(item => item.mime === event.target.value)) }} className="studio-input mt-2 w-full">{OUTPUT_FORMATS.map(item => <option key={item.mime} value={item.mime}>{item.label}</option>)}</select></label>
        {strategy === 'target' && format.mime !== 'image/png' && <label className="block text-sm font-medium">Maximum quality <span className="float-right">{quality}%</span><input type="range" min={minQuality} max="100" value={quality} onChange={event => { clearOutput(); setQuality(Number(event.target.value)) }} className="mt-3 w-full" /></label>}
        {strategy === 'quality' && format.mime === 'image/png' && <p className="text-xs text-slate-500 dark:text-slate-400">PNG is lossless, so its quality percentage does not change file size.</p>}
        <label className="block text-sm font-medium">File name<div className="mt-2 flex items-center rounded-xl border border-slate-200 dark:border-slate-700"><input value={filename} onChange={event => setFilename(event.target.value)} className="min-w-0 flex-1 bg-transparent px-3 py-2 outline-none" /><span className="pr-3 text-slate-500">.{format.extension}</span></div></label>
        {!validTarget && strategy === 'target' && <p role="alert" className="text-sm text-rose-600">Enter a target from 1 byte to 100 MB.</p>}
        <button type="button" onClick={handleCompress} disabled={busy || (strategy === 'target' && !validTarget)} className="studio-button w-full disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Compressing…' : 'Compress image'}</button>
        {output && <button type="button" onClick={() => downloadBlob(output.blob, `${filename.trim() || 'compressed-image'}.${output.format.extension}`)} className="w-full rounded-xl border-2 border-indigo-600 px-5 py-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Download image</button>}
      </div>
    </div>}
    {message && image && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">{message}</p>}
  </div>
}
