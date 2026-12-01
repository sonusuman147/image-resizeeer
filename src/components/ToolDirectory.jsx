import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Heart, Search } from 'lucide-react'
import { toolGroups, tools } from '../utils/tools'
import { useLocalHistory } from '../hooks/useLocalHistory'
import { toggleFavorite } from '../utils/localHistory'

export default function ToolDirectory() {
  const [query, setQuery] = useState('')
  const history = useLocalHistory()
  const matches = useMemo(() => tools.filter(tool =>
    `${tool.name} ${tool.description} ${tool.group}`.toLowerCase().includes(query.trim().toLowerCase())
  ), [query])

  return <section id="tools" className="scroll-mt-24 py-20 sm:py-24">
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="studio-eyebrow">The toolkit</p><h2 className="studio-heading mt-2">Find the right tool.</h2><p className="studio-copy mt-3">Choose a tool, or favorite it for quick access later.</p></div>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-slate-500 dark:border-slate-700 dark:bg-slate-900 sm:w-64">
        <Search size={18} aria-hidden="true" /><span className="sr-only">Search tools</span>
        <input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search tools" className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 dark:text-white" />
      </label>
    </div>
    {toolGroups.map(group => {
      const items = matches.filter(tool => tool.group === group)
      if (!items.length) return null
      return <div key={group} className="mt-9"><h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">{group}</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map(tool => <div key={tool.path} className="studio-card group relative">
          <Link to={tool.path} className="flex h-full items-start gap-4 p-5 pr-12">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300"><tool.icon size={21} strokeWidth={1.8} /></span>
          <span className="min-w-0"><span className="block font-semibold text-slate-900 dark:text-white">{tool.name}</span><span className="mt-1 block text-sm leading-5 text-slate-500 dark:text-slate-400">{tool.description}</span>{!tool.available && <span className="mt-2 inline-block text-xs font-semibold text-indigo-600 dark:text-indigo-400">Coming Soon</span>}</span>
          <ArrowRight size={16} className="ml-auto mt-1 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>{tool.available && <button type="button" onClick={() => toggleFavorite(tool.path)} aria-label={`${history.favorites.includes(tool.path) ? 'Remove' : 'Add'} ${tool.name} ${history.favorites.includes(tool.path) ? 'from' : 'to'} favorites`} aria-pressed={history.favorites.includes(tool.path)} className="absolute right-3 top-3 rounded-lg p-2 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-400/10"><Heart size={17} fill={history.favorites.includes(tool.path) ? 'currentColor' : 'none'} /></button>}</div>)}</div>
      </div>
    })}
    {!matches.length && <p role="status" className="mt-8 text-sm text-slate-500">No tools match “{query}”.</p>}
  </section>
}
