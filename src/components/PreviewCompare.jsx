import { useRef, useState } from 'react'
import { Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { formatBytes } from '../utils/resizeImage'

export default function PreviewCompare({ originalUrl, resizedUrl, originalDims, resizedDims, originalSize, editedSize, busy = false }) {
  const [position, setPosition] = useState(50)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const drag = useRef(null)
  const frame = useRef(null)

  function updatePosition(clientX) {
    const rect = frame.current.getBoundingClientRect()
    setPosition(Math.max(0, Math.min(100, (clientX - rect.left) / rect.width * 100)))
  }

  return <section aria-label="Before and after preview" className="glass rounded-3xl p-4 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="text-xs text-slate-600 dark:text-slate-300"><span className="font-semibold">Original</span> {originalDims.width} × {originalDims.height} px{originalSize != null && ` · ${formatBytes(originalSize)}`}</div>
      <div className="text-xs text-indigo-600 dark:text-indigo-300"><span className="font-semibold">Preview</span> {resizedDims.width} × {resizedDims.height} px{editedSize != null && ` · ${formatBytes(editedSize)}`}</div>
    </div>
    <div ref={frame} className="relative aspect-[4/3] max-h-[560px] overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#00000008_0%_25%,transparent_0%_50%)] bg-[length:20px_20px]" onPointerDown={event => { if (event.target instanceof HTMLInputElement) return; event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, pan, moving: event.shiftKey && zoom > 1 }; if (!drag.current.moving) updatePosition(event.clientX) }} onPointerMove={event => { if (!drag.current) return; if (drag.current.moving) setPan({ x: drag.current.pan.x + event.clientX - drag.current.x, y: drag.current.pan.y + event.clientY - drag.current.y }); else updatePosition(event.clientX) }} onPointerUp={event => { drag.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId) }} onPointerCancel={() => { drag.current = null }}>
      <div className="absolute inset-0" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center' }}>
        <img src={resizedUrl} alt="Edited preview" className="absolute inset-0 h-full w-full object-contain" draggable={false} />
        <img src={originalUrl} alt="Original preview" className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }} draggable={false} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${position}%` }} />
      </div>
      {busy && <div role="status" className="absolute bottom-3 left-3 rounded-lg bg-slate-900/85 px-3 py-1.5 text-xs font-medium text-white">Processing preview…</div>}
    </div>
    <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-300">Before / after split, {position}% original<input type="range" min="0" max="100" value={position} onChange={event => setPosition(Number(event.target.value))} className="mt-3 w-full" /></label>
    <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(0.5, value - 0.25))} className="studio-input"><ZoomOut size={17} /></button><span className="w-12 text-center text-xs font-mono">{Math.round(zoom * 100)}%</span><button type="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(4, value + 0.25))} className="studio-input"><ZoomIn size={17} /></button><button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }} className="studio-input inline-flex items-center gap-2 text-xs"><RotateCcw size={15} />Fit view</button><span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500"><Move size={14} />Shift + drag to pan</span></div>
  </section>
}
