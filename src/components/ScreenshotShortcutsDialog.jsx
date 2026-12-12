import { useEffect, useState } from 'react'

const shortcuts = [
  ['Ctrl/⌘ + Z', 'Undo'], ['Ctrl/⌘ + Shift + Z or Ctrl/⌘ + Y', 'Redo'], ['Ctrl/⌘ + V', 'Paste an image from the clipboard'],
  ['Ctrl/⌘ + D', 'Duplicate selected object'], ['Delete', 'Remove selected objects'], ['Escape', 'Deselect objects or close a menu'],
  ['Arrow keys', 'Move selected objects 1 pixel'], ['Shift + Arrow keys', 'Move selected objects 10 pixels'],
  ['Space + drag', 'Pan the canvas'], ['Ctrl/⌘ + A', 'Select all editable canvas objects'],
]

export default function ScreenshotShortcutsDialog({ onClose }) {
  const [query, setQuery] = useState('')
  useEffect(() => { const close = event => { if (event.key === 'Escape') onClose() }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close) }, [onClose])
  const matches = shortcuts.filter(([keys, action]) => `${keys} ${action}`.toLowerCase().includes(query.toLowerCase()))
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" className="studio-card w-full max-w-xl space-y-4 p-5 shadow-2xl">
      <div className="flex items-center justify-between gap-3"><h2 className="font-display text-xl font-semibold">Keyboard shortcuts</h2><button type="button" className="studio-input" onClick={onClose}>Close</button></div>
      <input autoFocus className="studio-input w-full" type="search" aria-label="Search shortcuts" placeholder="Search shortcuts" value={query} onChange={event => setQuery(event.target.value)} />
      <ul className="max-h-[60vh] space-y-2 overflow-auto text-sm">{matches.map(([keys, action]) => <li key={keys} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 py-2 dark:border-slate-700"><span>{action}</span><kbd className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs dark:bg-slate-800">{keys}</kbd></li>)}</ul>
      {!matches.length && <p className="text-sm">No matching shortcuts.</p>}
      <p className="text-xs text-slate-500">Canvas shortcuts work after selecting the canvas. Text fields keep their normal keyboard behavior.</p>
    </section>
  </div>
}
