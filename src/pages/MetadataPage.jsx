import { useEffect, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import { CLEAN_FORMATS, cleanImage, displayTag, hasSensitiveMetadata, inspectImage } from '../utils/imageMetadata'

const fields = [
  ['Camera maker', 'Make'], ['Camera model', 'Model'], ['Lens', 'LensModel'], ['Software', 'Software'],
  ['Captured', 'DateTimeOriginal'], ['Created', 'CreateDate'], ['Modified', 'ModifyDate'],
  ['Orientation', 'Orientation'], ['Exposure time', 'ExposureTime'], ['Aperture', 'FNumber'],
  ['ISO', 'ISO'], ['Focal length', 'FocalLength'],
]

export default function MetadataPage() {
  const [file, setFile] = useState(null), [image, setImage] = useState(null), [url, setUrl] = useState('')
  const [report, setReport] = useState(null), [format, setFormat] = useState('image/png')
  const [quality, setQuality] = useState(92), [filename, setFilename] = useState('image-clean')
  const [busy, setBusy] = useState(false), [verified, setVerified] = useState(null), [error, setError] = useState('')
  const sourceRef = useRef(null), mounted = useRef(true), request = useRef(0)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; request.current++; if (sourceRef.current) URL.revokeObjectURL(sourceRef.current) } }, [])

  async function handleFile(nextFile, uploadError) {
    if (uploadError) { setError(uploadError); return }
    const id = ++request.current
    setBusy(true); setError(''); setVerified(null)
    try {
      const loaded = await loadImage(nextFile)
      try {
        const details = await inspectImage(nextFile, loaded.img)
        if (!mounted.current || id !== request.current) { URL.revokeObjectURL(loaded.url); return }
        if (sourceRef.current) URL.revokeObjectURL(sourceRef.current)
        sourceRef.current = loaded.url; setFile(nextFile); setImage(loaded.img); setUrl(loaded.url); setReport(details)
        setFormat(details.scan.mime); setFilename(`${nextFile.name.replace(/\.[^/.]+$/, '')}-clean`)
      } catch (cause) { URL.revokeObjectURL(loaded.url); throw cause }
    } catch (cause) { if (mounted.current && id === request.current) setError(cause.message) }
    finally { if (mounted.current && id === request.current) setBusy(false) }
  }
  function remove() { request.current++; if (sourceRef.current) URL.revokeObjectURL(sourceRef.current); sourceRef.current = null; setFile(null); setImage(null); setUrl(''); setReport(null); setVerified(null); setError('') }

  async function downloadClean() {
    if (!image || busy) return
    setBusy(true); setError(''); setVerified(null)
    try {
      const result = await cleanImage(image, format, quality / 100)
      if (!mounted.current) return
      setVerified({ size: result.blob.size, format: result.scan.format, dpi: result.scan.found.dpi })
      downloadBlob(result.blob, `${filename.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '-') || 'image-clean'}.${CLEAN_FORMATS[format]}`)
    } catch (cause) { if (mounted.current) setError(cause.message) }
    finally { if (mounted.current) setBusy(false) }
  }

  const availableTags = report ? Object.entries(report.tags).filter(([, value]) => value !== undefined && value !== null && typeof value !== 'object' || value instanceof Date) : []
  return <div className="space-y-6">
    <div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">Inspect and remove embedded image metadata locally. Camera details, timestamps, and GPS coordinates never leave this browser. A cleaned download is re-encoded and checked before saving; its pixels or file size may change. Browser encoders may add nonsensitive color or resolution information.</div>
    {!file ? <UploadZone onFile={handleFile} error={error} acceptedTypes={['image/png', 'image/jpeg', 'image/webp']} supportedLabel="PNG, JPG, WebP" /> : <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3"><div className="studio-card p-5"><h2 className="mb-4 font-display text-lg font-semibold">Image</h2><div className="flex min-h-64 items-center justify-center rounded-xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-4 dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]"><img src={url} alt="Image being inspected" className="max-h-[480px] max-w-full object-contain" /></div><p className="mt-3 break-all text-sm font-medium">{file.name}</p></div><div className="studio-card p-5"><h2 className="mb-4 font-display text-lg font-semibold">File information</h2><dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm"><dt className="text-slate-500">Detected format</dt><dd>{report?.scan.format || 'Unavailable'}</dd><dt className="text-slate-500">Reported type</dt><dd>{file.type || 'Unavailable'}</dd><dt className="text-slate-500">Dimensions</dt><dd>{image.naturalWidth} × {image.naturalHeight} px</dd><dt className="text-slate-500">File size</dt><dd>{formatBytes(file.size)}</dd><dt className="text-slate-500">DPI</dt><dd>{report?.dpi ? `${report.dpi} DPI` : 'Not present'}</dd></dl><p className="mt-3 text-xs text-slate-500">Dimensions are browser-decoded pixels. File creation and modification times are shown only when embedded in the image; operating-system file timestamps are not EXIF metadata.</p></div>
        <div className="studio-card p-5"><h2 className="mb-4 font-display text-lg font-semibold">Camera and timestamps</h2><dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">{fields.map(([label, key]) => <div key={key} className="col-span-2 grid grid-cols-2 gap-4"><dt className="text-slate-500">{label}</dt><dd className="break-words">{displayTag(report?.tags[key])}</dd></div>)}</dl></div>
        <div className="studio-card p-5"><h2 className="mb-4 font-display text-lg font-semibold">GPS and embedded tags</h2><p className="text-sm">Latitude: <strong>{displayTag(report?.gps?.latitude ?? report?.tags?.latitude ?? report?.tags?.GPSLatitude)}</strong></p><p className="mt-2 text-sm">Longitude: <strong>{displayTag(report?.gps?.longitude ?? report?.tags?.longitude ?? report?.tags?.GPSLongitude)}</strong></p><p className="mt-3 text-xs text-slate-500">GPS values are displayed only here and are never sent to a map or server.</p><div className="mt-4 flex flex-wrap gap-2 text-xs">{Object.entries(report?.scan.found || {}).filter(([key]) => key !== 'dpi').map(([key, present]) => <span key={key} className={`rounded-full px-2 py-1 ${present ? 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{key.toUpperCase()}: {present ? 'present' : 'not found'}</span>)}</div>{report?.parseError && <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">{report.parseError}</p>}<details className="mt-4"><summary className="cursor-pointer text-sm font-medium text-indigo-600 dark:text-indigo-400">All decoded tags ({availableTags.length})</summary>{availableTags.length ? <dl className="mt-3 max-h-72 space-y-2 overflow-auto text-xs">{availableTags.map(([key, value]) => <div key={key} className="grid grid-cols-2 gap-3 border-b border-slate-100 pb-2 dark:border-slate-800"><dt className="break-all font-medium">{key}</dt><dd className="break-all">{displayTag(value)}</dd></div>)}</dl> : <p className="mt-2 text-sm text-slate-500">No readable embedded tags were found.</p>}</details></div><button type="button" onClick={remove} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Inspect another image</button></div>
      <div data-editing-panel className="space-y-5 lg:col-span-2"><div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Privacy check</h2><p className="text-sm text-slate-600 dark:text-slate-300">{hasSensitiveMetadata(report?.scan.found || {}) ? 'Embedded metadata was detected. Clean the file before sharing it.' : 'No sensitive metadata chunks were detected. A clean export still verifies its output.'}</p><p className="text-xs text-slate-500">A browser decode and re-encode removes embedded tags together. Selective preservation of individual EXIF fields is unavailable.</p></div><div className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Remove metadata</h2><label className="block text-sm font-medium">Clean output format<select value={format} onChange={event => { setFormat(event.target.value); setVerified(null) }} className="studio-input mt-2 w-full"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label><label className="block text-sm font-medium">Quality: {quality}%<input type="range" min="10" max="100" value={quality} disabled={format === 'image/png'} onChange={event => { setQuality(Number(event.target.value)); setVerified(null) }} className="mt-3 w-full" /></label><label className="block text-sm font-medium">File name<input value={filename} onChange={event => setFilename(event.target.value)} className="studio-input mt-2 w-full" /></label><button type="button" onClick={downloadClean} disabled={busy} className="studio-button w-full disabled:opacity-50">{busy ? 'Cleaning and verifying…' : 'Download clean image'}</button>{verified && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Verified {verified.format} output ({formatBytes(verified.size)}): no sensitive metadata chunks found.{verified.dpi ? ` Encoder resolution: ${verified.dpi} DPI.` : ''}</p>}<p className="text-xs text-slate-500">PNG and WebP preserve transparency where possible. JPG replaces transparency with white. GIF, BMP, HEIC, TIFF, and other formats cannot be exported here.</p></div></div>
    </div>}
    {busy && !file && <p role="status" className="text-sm">Reading image metadata…</p>}
    {error && file && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
  </div>
}
