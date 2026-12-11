import { useEffect, useState } from 'react'
import { Download, FilePlus2, RotateCw, Scissors, Trash2 } from 'lucide-react'
import { downloadBlob, formatBytes } from '../utils/resizeImage'
import { exportPages, loadPdf, mergePdfs, parsePageSelection, pdfToImages, safePdfName } from '../utils/pdfTools'

const actions = [
  ['merge', 'Merge PDFs', 'Combine documents in their selected order.'],
  ['split', 'Split / extract pages', 'Keep selected pages in a new PDF.'],
  ['rotate', 'Rotate pages', 'Rotate selected pages by 90 degrees.'],
  ['images', 'PDF to images', 'Render pages as local PNG downloads.'],
  ['compress', 'Optimize PDF', 'Apply safe object stream optimization when possible.'],
]

export default function PdfToolsPage() {
  const [mode, setMode] = useState('merge'), [items, setItems] = useState([]), [selection, setSelection] = useState('1'), [name, setName] = useState('pixel-fit-pdf'), [error, setError] = useState(''), [status, setStatus] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => () => items.forEach(item => item.url && URL.revokeObjectURL(item.url)), [items])
  async function add(files) {
    setError(''); const incoming = [...files]
    for (const file of incoming.slice(0, 10)) try { const doc = await loadPdf(file); setItems(current => [...current, { file, doc, pages: doc.getPageCount(), url: URL.createObjectURL(file) }]) } catch (cause) { setError(cause.message) }
  }
  function remove(index) { setItems(current => current.filter((_, itemIndex) => itemIndex !== index)) }
  function move(index, delta) { setItems(current => { const target = index + delta; if (target < 0 || target >= current.length) return current; const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; return next }) }
  async function run() {
    if (!items.length || busy) return
    setBusy(true); setError(''); setStatus('Preparing…')
    try {
      if (mode === 'images') {
        const blobs = await pdfToImages(items[0].file, (done, total) => setStatus(`Rendering page ${done} of ${total}…`))
        for (let index = 0; index < blobs.length; index++) downloadBlob(blobs[index], `${name || 'page'}-${index + 1}.png`)
      } else {
        const selections = items.map(item => ({ doc: item.doc, indexes: mode === 'merge' ? item.doc.getPageIndices() : parsePageSelection(selection, item.pages) }))
        if (mode !== 'merge' && selections.every(item => !item.indexes.length)) throw new Error('Enter page numbers such as 1, 3-5.')
        const blob = mode === 'merge' ? await mergePdfs(items.map(item => item.doc)) : mode === 'compress' ? new Blob([await items[0].doc.save({ useObjectStreams: true, addDefaultPage: false })], { type: 'application/pdf' }) : await exportPages(selections, mode === 'rotate' ? 90 : 0)
        downloadBlob(blob, safePdfName(name)); setStatus(`Saved ${formatBytes(blob.size)}. PDF structure was preserved; meaningful compression is not guaranteed.`)
      }
    } catch (cause) { setError(cause.message) } finally { setBusy(false) }
  }
  return <div className="space-y-6">
    <div className="studio-card p-5 text-sm text-slate-600 dark:text-slate-300">PDFs are processed locally in your browser. Encrypted, malformed, or very large files may not be readable. PDF compression is intentionally conservative: this tool preserves content and will warn when it cannot meaningfully reduce a file.</div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label="PDF operations">{actions.map(([id, label, description]) => <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => { setMode(id); setError(''); setStatus('') }} className={`rounded-xl border p-3 text-left text-sm ${mode === id ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20' : 'border-slate-200 dark:border-slate-700'}`}><span className="block font-semibold">{label}</span><span className="mt-1 block text-xs opacity-75">{description}</span></button>)}</div>
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]"><section className="studio-card space-y-4 p-5"><div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">PDF files</h2><label className="studio-button cursor-pointer text-sm"><FilePlus2 size={16} aria-hidden="true" /> Add PDFs<input type="file" accept="application/pdf" multiple className="sr-only" onChange={event => { add(event.target.files); event.target.value = '' }} /></label></div>{!items.length && <label className="flex min-h-40 cursor-pointer items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-700">Choose one or more PDF files<input type="file" accept="application/pdf" multiple className="sr-only" onChange={event => { add(event.target.files); event.target.value = '' }} /></label>}<ol className="space-y-2" aria-label="PDF order and previews">{items.map((item, index) => <li key={item.file.name + index} className="grid grid-cols-[56px_1fr_auto] items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><iframe title={`${item.file.name} preview`} src={item.url} className="h-16 w-14 rounded border border-slate-200 object-cover" /><span className="min-w-0 truncate">{index + 1}. {item.file.name} · {item.pages} pages · {formatBytes(item.file.size)}</span><span className="flex gap-1"><button type="button" aria-label={`Move ${item.file.name} up`} disabled={!index} onClick={() => move(index, -1)}>↑</button><button type="button" aria-label={`Move ${item.file.name} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}>↓</button><button type="button" aria-label={`Remove ${item.file.name}`} onClick={() => remove(index)}><Trash2 size={16} /></button></span></li>)}</ol>{mode !== 'merge' && mode !== 'images' && mode !== 'compress' && <label className="block text-sm font-medium">Pages to use<input value={selection} onChange={event => setSelection(event.target.value)} className="studio-input mt-2 w-full" placeholder="1, 3-5" /></label>}<div className="flex flex-wrap gap-2"><button type="button" onClick={run} disabled={!items.length || busy} className="studio-button disabled:opacity-50">{busy ? 'Working…' : mode === 'images' ? <><Download size={16} /> Render PNGs</> : mode === 'rotate' ? <><RotateCw size={16} /> Rotate and download</> : mode === 'split' ? <><Scissors size={16} /> Extract pages</> : mode === 'compress' ? 'Optimize and download' : 'Merge and download'}</button><label className="studio-input cursor-pointer text-sm">Add more<input type="file" accept="application/pdf" multiple className="sr-only" onChange={event => { add(event.target.files); event.target.value = '' }} /></label></div></section><aside className="studio-card space-y-4 p-5"><h2 className="font-display text-lg font-semibold">Output</h2><label className="block text-sm font-medium">File name<input value={name} onChange={event => setName(event.target.value)} className="studio-input mt-2 w-full" /></label><p className="text-xs text-slate-500">Page previews and ordering controls are shown for each document. Add PDFs in the order you want them merged.</p>{status && <p role="status" className="text-sm text-indigo-600 dark:text-indigo-300">{status}</p>}</aside></div>{error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}</div>
}
