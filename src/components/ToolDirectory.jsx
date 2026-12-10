import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Heart, Search } from 'lucide-react'
import { toolGroups, toolExamples, tools } from '../utils/tools'
import { matchesTool } from '../utils/toolSearch'
import { useLocalHistory } from '../hooks/useLocalHistory'
import { setDashboardFilter, toggleFavorite } from '../utils/localHistory'

const filters = ['All', 'Image', 'Creative', 'Document', 'Advanced', 'Favorites']
const advancedPaths = new Set(['/batch', '/background-remover', '/photo-editor', '/metadata', '/document-tools'])

function inFilter(tool, filter, favorites) {
  if (filter === 'Favorites') return favorites.includes(tool.path)
  if (filter === 'Advanced') return advancedPaths.has(tool.path)
  if (filter === 'Image') return tool.group === 'Image essentials'
  if (filter === 'Creative') return tool.group === 'Creative tools'
  if (filter === 'Document') return tool.group === 'Documents'
  return true
}

export default function ToolDirectory() {
  const [query, setQuery] = useState('')
  const searchRef = useRef(null)
  const history = useLocalHistory()
  const filter = filters.includes(history.dashboardFilter) ? history.dashboardFilter : 'All'
  const matches = useMemo(() => tools.filter(tool => inFilter(tool, filter, history.favorites) && matchesTool(tool, query)), [filter, history.favorites, query])

  useEffect(() => {
    const onKeyDown = event => {
      const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))
      if ((event.key === '/' && !typing) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault()
        document.getElementById('tools')?.scrollIntoView()
        searchRef.current?.focus()
      }
      if (event.key === 'Escape' && document.activeElement === searchRef.current) {
        setQuery('')
        searchRef.current.blur()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return <section id="tools" className="scroll-mt-24 py-20 sm:py-24">
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="studio-eyebrow">The toolkit</p><h2 className="studio-heading mt-2">Find the right tool.</h2><p className="studio-copy mt-3">Search by task or format, then save favorites for quick access.</p></div>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-slate-500 dark:border-slate-700 dark:bg-slate-900 sm:w-72">
        <Search size={18} aria-hidden="true" /><span className="sr-only">Search tools</span>
        <input ref={searchRef} value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search tools (press /)" className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 dark:text-white" />
      </label>
    </div>
    <div role="group" aria-label="Filter tools" className="mt-7 flex flex-wrap gap-2">{filters.map(option => <button key={option} type="button" onClick={() => setDashboardFilter(option)} aria-pressed={filter === option} className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${filter === option ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'}`}>{option}</button>)}</div>
    <p role="status" className="mt-4 text-sm text-slate-500 dark:text-slate-400">{matches.length} {matches.length === 1 ? 'tool' : 'tools'} found</p>
    {toolGroups.map(group => {
      const items = matches.filter(tool => tool.group === group)
      if (!items.length) return null
      return <div key={group} className="mt-9"><h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">{group}</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(tool => <div key={tool.path} className="studio-card group relative min-h-44 overflow-hidden">
          <Link to={tool.path} className="flex h-full items-start gap-4 p-5 pr-12">
            <span className="studio-tool-icon shrink-0"><tool.icon size={21} strokeWidth={1.8} aria-hidden="true" /></span>
            <span className="min-w-0"><span className="block font-semibold text-slate-900 dark:text-white">{tool.name}</span><span className="mt-1 block text-sm leading-5 text-slate-500 dark:text-slate-400">{tool.description}</span><span className="mt-3 block text-xs leading-5 text-slate-500 dark:text-slate-400">{toolExamples[tool.path]}</span>{!tool.available && <span className="mt-2 inline-block text-xs font-semibold text-indigo-600 dark:text-indigo-400">Coming Soon</span>}</span>
            <ArrowRight size={16} className="ml-auto mt-1 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>{tool.available && <button type="button" onClick={() => toggleFavorite(tool.path)} aria-label={`${history.favorites.includes(tool.path) ? 'Remove' : 'Add'} ${tool.name} ${history.favorites.includes(tool.path) ? 'from' : 'to'} favorites`} aria-pressed={history.favorites.includes(tool.path)} className="absolute right-3 top-3 rounded-lg p-2 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-400/10"><Heart size={17} fill={history.favorites.includes(tool.path) ? 'currentColor' : 'none'} /></button>}</div>)}</div>
      </div>
    })}
    {!matches.length && <p className="mt-8 text-sm text-slate-500">No tools match this search and filter.</p>}
  </section>
}
