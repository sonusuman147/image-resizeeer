import { useEffect, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import BatchConvert from '../components/BatchConvert'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import { canEncode, CONVERT_FORMATS, convertImage, identifyImage, unavailableFormats } from '../utils/convertImage'

const acceptedTypes = [
  'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif',
  'image/bmp', 'image/x-ms-bmp', 'image/x-icon', 'image/vnd.microsoft.icon',
  'image/heic', 'image/heif', 'image/tiff',
]

export default function ConvertPage() {
  const [file, setFile] = useState(null)
  const [image, setImage] = useState(null)
  const [sourceUrl, setSourceUrl] = useState(null)
  const [sourceFormat, setSourceFormat] = useState('')
  const [format, setFormat] = useState(CONVERT_FORMATS[0])
  const [supported, setSupported] = useState({})
  const [quality, setQuality] = useState(90)
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [background, setBackground] = useState('#ffffff')
  const [filename, setFilename] = useState('converted-image')
  const [output, setOutput] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sourceRef = useRef(null)
  const outputRef = useRef(null)
  const generation = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    let cancelled = false
    Promise.all(CONVERT_FORMATS.map(async item => [item.extension, await canEncode(item)])).then(entries => {
      if (!cancelled) {
        const available = Object.fromEntries(entries)
        setSupported(available)
        if (!available[format.extension]) setFormat(CONVERT_FORMATS.find(item => available[item.extension]) || CONVERT_FORMATS[0])
      }
    })
    return () => {
      cancelled = true
      mounted.current = false
      generation.current++
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      if (outputRef.current) URL.revokeObjectURL(outputRef.current)
    }
  }, [])

  function clearOutput() {
    generation.current++
    if (outputRef.current) URL.revokeObjectURL(outputRef.current)
    outputRef.current = null
    setOutput(null)
    setError('')
    setBusy(false)
  }

  async function handleFile(nextFile, uploadError) {
    if (uploadError) { setError(uploadError); return }
    const request = ++generation.current
    try {
      const detected = await identifyImage(nextFile)
      const loaded = await loadImage(nextFile).catch(() => {
        throw new Error(`This browser cannot decode ${detected} images. Choose a PNG, JPG, or WebP file instead.`)
      })
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(loaded.url); return }
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
      clearOutput()
      sourceRef.current = loaded.url
      setSourceUrl(loaded.url)
      setSourceFormat(detected)
      setFile(nextFile)
      setImage(loaded.img)
      setFilename(nextFile.name.replace(/\.[^/.]+$/, '') + '-converted')
      setWidth(String(loaded.img.naturalWidth))
      setHeight(String(loaded.img.naturalHeight))
    } catch (cause) {
      if (mounted.current && request === generation.current) setError(cause.message)
    }
  }

  async function convert() {
    if (!image || supported[format.extension] !== true) return
    const request = ++generation.current
    setBusy(true)
    setError('')
    try {
      const blob = await convertImage({ image, format, quality: Number(quality) / 100, background, width: Number(width), height: Number(height) })
      if (!mounted.current || request !== generation.current) return
      if (outputRef.current) URL.revokeObjectURL(outputRef.current)
      const url = URL.createObjectURL(blob)
      outputRef.current = url
      setOutput({ blob, url, format })
    } catch (cause) {
      if (mounted.current && request === generation.current) setError(cause.message)
    } finally {
      if (mounted.current && request === generation.current) setBusy(false)
    }
  }

  function removeFile() {
    clearOutput()
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
    sourceRef.current = null
    setFile(null)
    setImage(null)
    setSourceUrl(null)
    setSourceFormat('')
  }

  return <div className="space-y-6">
    {!image ? <UploadZone onFile={handleFile} error={error} acceptedTypes={acceptedTypes} allowUnrecognizedMime supportedLabel="PNG, JPG, WebP, GIF, AVIF, BMP, ICO, HEIC, TIFF when supported by your browser" /> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <div className="studio-card grid gap-4 p-5 sm:grid-cols-2">
          <div><h2 className="mb-3 text-sm font-semibold">Original · {sourceFormat}</h2><div className="flex h-64 items-center justify-center rounded-xl bg-slate-100 p-3 dark:bg-slate-800"><img src={sourceUrl} alt="Original image" className="max-h-full max-w-full object-contain" /></div><p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{formatBytes(file.size)} · {image.naturalWidth} × {image.naturalHeight} px</p></div>
          <div><h2 className="mb-3 text-sm font-semibold">Converted · {output?.format.label || 'Preview'}</h2><div className="flex h-64 items-center justify-center rounded-xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-3 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]">{output ? <img src={output.url} alt="Converted image preview" className="max-h-full max-w-full object-contain" /> : <p className="text-sm text-slate-500">Convert to preview</p>}</div><p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{output ? `${formatBytes(output.blob.size)} · ${width} × ${height} px` : '—'}</p></div>
          {output && <p className="border-t border-slate-200 pt-3 text-sm font-medium dark:border-slate-700 sm:col-span-2">{output.blob.size < file.size ? `${((1 - output.blob.size / file.size) * 100).toFixed(1)}% smaller` : `${((output.blob.size / file.size - 1) * 100).toFixed(1)}% larger`}</p>}
        </div>
        <button type="button" onClick={removeFile} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Choose a different image</button>
      </div>
      <div data-editing-panel className="space-y-5 lg:col-span-2">
        <div className="studio-card space-y-5 p-5">
          <h2 className="font-display text-lg font-semibold">Export settings</h2>
          <label className="block text-sm font-medium">Output format<select value={format.extension} onChange={event => { clearOutput(); setFormat(CONVERT_FORMATS.find(item => item.extension === event.target.value)) }} className="studio-input mt-2 w-full">{CONVERT_FORMATS.filter(item => supported[item.extension] === true).map(item => <option key={item.extension} value={item.extension}>{item.label}</option>)}</select></label>
          <p className="text-xs text-slate-500 dark:text-slate-400">Formats are enabled after this browser proves it can encode them. JPG and JPEG use the same image data with the selected extension.</p>
          <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Width (px)<input type="number" min="1" max="16384" value={width} onChange={event => { clearOutput(); setWidth(event.target.value) }} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Height (px)<input type="number" min="1" max="16384" value={height} onChange={event => { clearOutput(); setHeight(event.target.value) }} className="studio-input mt-2 w-full" /></label></div>
          {format.mime !== 'image/png' && <label className="block text-sm font-medium">Quality <span className="float-right font-mono">{quality}%</span><input type="range" min="1" max="100" value={quality} onChange={event => { clearOutput(); setQuality(event.target.value) }} className="mt-3 w-full" /></label>}
          {format.mime === 'image/jpeg' && <label className="flex items-center justify-between gap-3 text-sm font-medium">Background for transparency<input aria-label="Background for transparency" type="color" value={background} onChange={event => { clearOutput(); setBackground(event.target.value) }} className="h-10 w-14 rounded-lg border border-slate-200 bg-transparent p-1 dark:border-slate-700" /></label>}
          {format.transparency && <p className="text-xs text-slate-500 dark:text-slate-400">Transparent pixels are retained when this browser supports them in {format.label}.</p>}
          <label className="block text-sm font-medium">File name<div className="mt-2 flex items-center rounded-xl border border-slate-200 dark:border-slate-700"><input value={filename} onChange={event => setFilename(event.target.value)} className="min-w-0 flex-1 bg-transparent px-3 py-2 outline-none" /><span className="pr-3 text-slate-500">.{format.extension}</span></div></label>
          <button type="button" onClick={convert} disabled={busy || supported[format.extension] !== true || !Number.isSafeInteger(Number(width)) || !Number.isSafeInteger(Number(height)) || Number(width) < 1 || Number(height) < 1} className="studio-button w-full disabled:opacity-50">{busy ? 'Converting…' : 'Convert image'}</button>
          {output && <button type="button" onClick={() => downloadBlob(output.blob, `${filename.trim() || 'converted-image'}.${output.format.extension}`)} className="w-full rounded-xl border-2 border-indigo-600 px-5 py-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Download image</button>}
        </div>
        <details className="studio-card p-5"><summary className="cursor-pointer text-sm font-semibold">Other formats</summary><div className="mt-3 space-y-2 text-xs text-slate-500 dark:text-slate-400"><p>AVIF export appears above only when this browser passes a real encoding check. BMP, ICO, HEIC, and TIFF files can be imported only when the browser decodes them.</p>{unavailableFormats.map(item => <p key={item.name}><strong>{item.name} export</strong> · {item.reason}</p>)}</div></details>
      </div>
    </div>}
    <BatchConvert format={format} quality={quality} background={background} />
    {error && image && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
