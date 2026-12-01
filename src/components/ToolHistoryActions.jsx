import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { BookmarkPlus, Heart, RotateCcw } from 'lucide-react'
import { useLocalHistory } from '../hooks/useLocalHistory'
import { applySettings, captureSettings, savePreset, toggleFavorite } from '../utils/localHistory'

export default function ToolHistoryActions({ tool }) {
  const history = useLocalHistory(), location = useLocation()
  const [selected, setSelected] = useState(''), [name, setName] = useState(''), [message, setMessage] = useState('')
  const options = [...history.presets.filter(item => item.path === tool.path), ...history.exports.filter(item => item.path === tool.path).slice(0, 10)]
  useEffect(() => { setSelected(new URLSearchParams(location.search).get('repeat') || '') }, [location.search])

  async function apply() {
    const item = options.find(entry => entry.id === selected)
    if (!item) { setMessage('Choose a saved export or preset.'); return }
    const count = await applySettings(item.settings)
    setMessage(count ? `Applied ${count} saved settings. Review them before processing.` : 'Upload an image first, then apply these settings. Some tools reveal controls after upload.')
  }
  function save() {
    try {
      const preset = savePreset(tool.path, name, captureSettings())
      setSelected(preset.id); setName(''); setMessage(`Saved “${preset.name}” on this device.`)
    } catch (cause) { setMessage(cause.message) }
  }

  return <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Your workspace</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Repeat safe settings or save a local preset. Images are not saved by default.</p></div><button type="button" onClick={() => toggleFavorite(tool.path)} aria-pressed={history.favorites.includes(tool.path)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><Heart size={16} fill={history.favorites.includes(tool.path) ? 'currentColor' : 'none'} />{history.favorites.includes(tool.path) ? 'Favorited' : 'Favorite'}</button></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="flex gap-2"><label className="min-w-0 flex-1 text-xs font-medium">Saved settings<select value={selected} onChange={event => setSelected(event.target.value)} className="studio-input mt-1 w-full"><option value="">Choose settings</option>{options.map(item => <option key={item.id} value={item.id}>{item.name || `${item.filename} · ${new Date(item.at).toLocaleString()}`}</option>)}</select></label><button type="button" onClick={apply} className="mt-5 inline-flex items-center gap-1 rounded-lg border border-indigo-300 px-3 text-xs font-semibold text-indigo-700 dark:border-indigo-600 dark:text-indigo-300"><RotateCcw size={14} />Apply</button></div><div className="flex gap-2"><label className="min-w-0 flex-1 text-xs font-medium">New preset name<input value={name} maxLength={60} onChange={event => setName(event.target.value)} placeholder="My settings" className="studio-input mt-1 w-full" /></label><button type="button" onClick={save} className="mt-5 inline-flex items-center gap-1 rounded-lg border border-indigo-300 px-3 text-xs font-semibold text-indigo-700 dark:border-indigo-600 dark:text-indigo-300"><BookmarkPlus size={14} />Save</button></div></div>
    {message && <p role="status" className="mt-3 text-xs text-indigo-700 dark:text-indigo-300">{message}</p>}
  </div>
}
