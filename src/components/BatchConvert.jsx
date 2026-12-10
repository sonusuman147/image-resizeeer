import { useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import { convertImage, identifyImage } from '../utils/convertImage'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import { safeFilename } from '../utils/safeFile'

const maxFiles = 30
const maxTotalBytes = 200 * 1024 * 1024

export default function BatchConvert({ format, quality, background }) {
  const [files, setFiles] = useState([])
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [results, setResults] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(true)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])

  function addFiles(incoming) {
    const chosen = [...incoming]
    setFiles(current => {
      const next = [...current]
      let total = next.reduce((sum, file) => sum + file.size, 0)
      for (const file of chosen) {
        if (next.length >= maxFiles || file.size > 25 * 1024 * 1024 || total + file.size > maxTotalBytes) {
          setError('Some files were skipped. Use up to 30 images, 25 MB each, and 200 MB total.')
          break
        }
        next.push(file)
        total += file.size
      }
      return next
    })
    setResults([])
  }

  async function convertAll() {
    setBusy(true)
    setError('')
    setResults([])
    const completed = []
    for (const file of files) {
      if (!active.current) break
      let url = null
      try {
        await identifyImage(file)
        const loaded = await loadImage(file)
        url = loaded.url
        const blob = await convertImage({ image: loaded.img, format, quality: quality / 100, background, width: width ? Number(width) : loaded.img.naturalWidth, height: height ? Number(height) : loaded.img.naturalHeight })
        completed.push({ file, blob, name: `${safeFilename(file.name.replace(/\.[^/.]+$/, ''), 'image')}.${format.extension}` })
      } catch (cause) {
        completed.push({ file, error: cause.message })
      } finally {
        if (url) URL.revokeObjectURL(url)
      }
      if (active.current) setResults([...completed])
    }
    if (active.current) setBusy(false)
  }

  async function downloadZip() {
    const zip = new JSZip()
    const used = new Set()
    for (const result of results.filter(item => item.blob)) {
      const dot = result.name.lastIndexOf('.')
      let name = result.name
      let count = 2
      while (used.has(name.toLowerCase())) name = `${result.name.slice(0, dot)} (${count++})${result.name.slice(dot)}`
      used.add(name.toLowerCase())
      zip.file(name, result.blob)
    }
    setBusy(true)
    try { downloadBlob(await zip.generateAsync({ type: 'blob' }), 'converted-images.zip') }
    catch (cause) { if (active.current) setError(cause.message) }
    finally { if (active.current) setBusy(false) }
  }

  return <section className="studio-card space-y-4 p-5" aria-label="Batch conversion">
    <div><h2 className="font-display text-lg font-semibold">Batch conversion</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Files stay in this browser. Up to 30 images, 25 MB each, 200 MB total.</p></div>
    <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Width (optional)<input type="number" min="1" max="16384" value={width} onChange={event => { setWidth(event.target.value); setResults([]) }} className="studio-input mt-2 w-full" /></label><label className="text-sm font-medium">Height (optional)<input type="number" min="1" max="16384" value={height} onChange={event => { setHeight(event.target.value); setResults([]) }} className="studio-input mt-2 w-full" /></label></div>
    <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/x-icon,image/heic,image/tiff" aria-label="Select images for batch conversion" onChange={event => { addFiles(event.target.files); event.target.value = '' }} className="block w-full text-sm" />
    {files.length > 0 && <><div className="flex flex-wrap gap-2"><button type="button" onClick={convertAll} disabled={busy} className="studio-button disabled:opacity-50">{busy ? 'Converting…' : `Convert ${files.length} images`}</button><button type="button" onClick={() => { setFiles([]); setResults([]); setError('') }} disabled={busy} className="studio-input text-sm">Clear all</button>{results.some(item => item.blob) && <button type="button" onClick={downloadZip} disabled={busy} className="studio-input text-sm">Download all as ZIP</button>}</div><ul className="space-y-2 text-sm">{files.map((file, index) => { const result = results[index]; return <li key={`${file.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><span className="min-w-0 truncate">{file.name} · {formatBytes(file.size)}{result?.blob && ` → ${formatBytes(result.blob.size)}`}</span><span>{result?.error ? <span role="alert" className="text-rose-600 dark:text-rose-400">{result.error}</span> : result?.blob ? 'Ready' : 'Waiting'}</span><button type="button" onClick={() => { setFiles(current => current.filter((_, position) => position !== index)); setResults([]) }} disabled={busy} className="text-indigo-600 disabled:opacity-50 dark:text-indigo-300">Remove</button></li> })}</ul></>}
    {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
  </section>
}
