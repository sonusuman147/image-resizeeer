import { useEffect, useRef, useState } from 'react'
import { runWorkflow, stepFields } from '../utils/imageWorkflow'
import { uniqueZipName } from '../utils/batchImages'
import { downloadBlob, formatBytes } from '../utils/resizeImage'

const key = 'pixelfit-workflows'
const presets = {
  Website: [{ kind: 'Resize', Width: '1200', Height: '' }, { kind: 'Convert', Format: 'image/webp' }],
  Thumbnail: [{ kind: 'Crop', Ratio: '1' }, { kind: 'Resize', Width: '320', Height: '320' }],
  'Application photo': [{ kind: 'Resize', Width: '600', Height: '600' }, { kind: 'Compress', 'Target KB': '200' }],
}

export default function WorkflowManager() {
  const [steps, setSteps] = useState(presets.Website)
  const [saved, setSaved] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) || {} } catch { return {} } })
  const [name, setName] = useState('')
  const [pattern, setPattern] = useState('{name}-{index}')
  const [files, setFiles] = useState([])
  const [jobs, setJobs] = useState([])
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState('')
  const queue = useRef([])
  const running = useRef(false)
  const active = useRef(null)

  useEffect(() => () => {
    active.current?.abort()
    for (const job of queue.current) job.controller.abort()
    queue.current = []
  }, [])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function update(id, changes) {
    setJobs(current => current.map(job => job.id === id ? { ...job, ...changes } : job))
  }
  async function drain() {
    if (running.current) return
    running.current = true
    try {
      while (queue.current.length) {
        const job = queue.current.shift()
        active.current = job.controller
        update(job.id, { status: 'Processing' })
        for (const [index, file] of job.files.entries()) {
          const signal = job.controller.signal
          if (signal.aborted) break
          const row = (patch) => setJobs(current => current.map(item => item.id === job.id
            ? { ...item, rows: item.rows.map((entry, i) => i === index ? { ...entry, ...patch } : entry) } : item))
          try {
            if (!file.type.startsWith('image/') || file.size > 25 * 1024 ** 2) throw new Error('Choose an image up to 25 MB.')
            const blob = await runWorkflow(file, job.steps, signal, done => row({ status: `Step ${done} of ${job.steps.length}` }))
            const extension = blob.type.replace('image/', '').replace('jpeg', 'jpg')
            const stem = job.pattern.replaceAll('{name}', file.name.replace(/\.[^.]+$/, '')).replaceAll('{index}', String(index + 1).padStart(3, '0'))
            const filename = (stem.replace(/[^\p{L}\p{N}._-]/gu, '-').slice(0, 120) || 'image') + '.' + extension
            row({ blob, filename, status: 'Done' })
            if (job.preview) setPreview(URL.createObjectURL(blob))
          } catch (error) { row({ status: signal.aborted ? 'Cancelled' : error.message }) }
        }
        const cancelled = job.controller.signal.aborted
        setJobs(current => current.map(item => item.id === job.id ? {
          ...item, status: cancelled ? 'Cancelled' : 'Finished',
          rows: item.rows.map(row => row.status === 'Waiting' && cancelled ? { ...row, status: 'Cancelled' } : row),
        } : item))
      }
    } finally { running.current = false; active.current = null }
  }

  function enqueue(inputs, previewOnly = false, config = { steps, pattern }) {
    if (jobs.length >= 8) { setMessage('Clear a finished job before adding another.'); return }
    const job = { ...config, id: crypto.randomUUID(), files: inputs, preview: previewOnly, controller: new AbortController(),
      rows: inputs.map(file => ({ name: file.name, status: 'Waiting' })), status: 'Queued' }
    queue.current.push(job)
    setJobs(current => [...current, job])
    void drain()
  }

  async function zip(job) {
    try {
      const { default: JSZip } = await import('jszip')
      const archive = new JSZip(), used = new Set()
      for (const row of job.rows) if (row.blob) archive.file(uniqueZipName(row.filename, used), row.blob)
      downloadBlob(await archive.generateAsync({ type: 'blob' }), 'workflow-output.zip')
    } catch (error) { setMessage(error.message) }
  }
  function move(index, offset) {
    const next = [...steps]
    const [step] = next.splice(index, 1)
    next.splice(index + offset, 0, step)
    setSteps(next)
  }
  return <section className="studio-card space-y-4 p-5" aria-label="Workflow builder">
    <h2 className="font-display text-xl font-semibold">Workflow builder and job queue</h2>
    <p className="text-sm">Apply ordered steps to local copies of your images. Jobs run one file at a time.</p>
    <div className="flex flex-wrap gap-2">
      {Object.entries(presets).map(([label, value]) => <button key={label} className="studio-input" onClick={() => setSteps(value)}>{label}</button>)}
    </div>
    <ol className="space-y-2">
      {steps.map((step, index) => <li key={index} className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
        <strong>{step.kind}</strong>
        {Object.keys(stepFields[step.kind]).map(field => <label key={field} className="text-sm">{field}
          {field === 'Format' ? <select className="studio-input ml-2" value={step[field]} onChange={e => setSteps(steps.map((item, i) => i === index ? { ...item, [field]: e.target.value } : item))}>
            {['image/jpeg', 'image/png', 'image/webp'].map(format => <option key={format}>{format}</option>)}
          </select> : <input className="studio-input ml-2 w-28" value={step[field]} onChange={e => setSteps(steps.map((item, i) => i === index ? { ...item, [field]: e.target.value } : item))} />}
        </label>)}
        <button className="studio-input" disabled={!index} onClick={() => move(index, -1)} aria-label={`Move step ${index + 1} up`}>↑</button>
        <button className="studio-input" disabled={index === steps.length - 1} onClick={() => move(index, 1)} aria-label={`Move step ${index + 1} down`}>↓</button>
        <button className="studio-input" onClick={() => setSteps(steps.filter((_, i) => i !== index))}>Remove</button>
      </li>)}
    </ol>
    <div className="flex flex-wrap gap-2">{Object.entries(stepFields).map(([kind, fields]) => <button key={kind} className="studio-input" onClick={() => setSteps([...steps, { kind, ...fields }])}>Add {kind.toLowerCase()}</button>)}</div>
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-sm">Workflow name<input className="studio-input ml-2" value={name} onChange={e => setName(e.target.value)} /></label>
      <button className="studio-button" disabled={!name.trim() || !steps.length} onClick={() => {
        try { const next = { ...saved, [name.trim()]: steps }; localStorage.setItem(key, JSON.stringify(next)); setSaved(next); setMessage('Workflow saved on this device.') }
        catch { setMessage('Local storage is unavailable.') }
      }}>Save workflow</button>
      <select className="studio-input" aria-label="Load saved workflow" value="" onChange={e => { setSteps(saved[e.target.value]); setName(e.target.value) }}>
        <option value="" disabled>Load saved workflow</option>
        {Object.keys(saved).map(label => <option key={label}>{label}</option>)}
      </select>
    </div>
    <label className="block text-sm">Workflow images<input className="ml-2 max-w-full" type="file" multiple accept="image/*" onChange={e => {
      const selected = [...e.target.files]
      if (selected.length > 50 || selected.reduce((total, file) => total + file.size, 0) > 200 * 1024 ** 2) {
        setFiles([]); setMessage('Select up to 50 files and 200 MB per job.'); return
      }
      setFiles(selected); setMessage('')
    }} /></label>
    <label className="block text-sm">Filename pattern<input className="studio-input ml-2" value={pattern} onChange={e => setPattern(e.target.value)} /></label>
    <p className="text-xs">Use {'{name}'} for the original name and {'{index}'} for the sequence number.</p>
    <div className="flex flex-wrap gap-2">
      <button className="studio-input" disabled={!steps.length || !files.length} onClick={() => { setPreview(''); enqueue(files.slice(0, 1), true) }}>Preview first image</button>
      <button className="studio-button" disabled={!steps.length || !files.length} onClick={() => enqueue(files)}>Queue job</button>
    </div>
    {preview && <img src={preview} alt="Workflow output preview" className="max-h-64 max-w-full rounded-xl object-contain" />}
    {message && <p role="status">{message}</p>}
    {jobs.map((job, index) => <article key={job.id} className="space-y-2 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
      <h3 className="font-semibold">{job.preview ? 'Preview' : `Job ${index + 1}`} · {job.status}</h3>
      <ul className="space-y-1 text-sm">{job.rows.map((row, i) => <li key={i} className="break-all">{row.name} · {row.status}
        {row.blob && <> · {formatBytes(row.blob.size)} · {row.blob.type} <button className="underline" onClick={() => downloadBlob(row.blob, row.filename)}>Download</button></>}
      </li>)}</ul>
      <div className="flex flex-wrap gap-2">
        {['Queued', 'Processing'].includes(job.status) ? <button className="studio-input" onClick={() => job.controller.abort()}>Cancel job</button> : <>
          {job.rows.some(row => !row.blob) && <button className="studio-input" onClick={() => enqueue(job.files.filter((_, i) => !job.rows[i].blob), job.preview, { steps: job.steps, pattern: job.pattern })}>Retry unfinished files</button>}
          {job.rows.some(row => row.blob) && <button className="studio-input" onClick={() => zip(job)}>Download job ZIP</button>}
          <button className="studio-input" onClick={() => { setJobs(jobs.filter(item => item.id !== job.id)); if (job.preview) setPreview('') }}>Clear job</button>
        </>}
      </div>
    </article>)}
  </section>
}
