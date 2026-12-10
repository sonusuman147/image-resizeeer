import { Link } from 'react-router-dom'
import { ArrowRight, Clock3, Heart } from 'lucide-react'
import { useLocalHistory } from '../hooks/useLocalHistory'
import { tools, toolExamples } from '../utils/tools'

export default function RecentTools() {
  const history = useLocalHistory()
  const recent = history.visits.slice(0, 4).map(visit => tools.find(tool => tool.path === visit.path)).filter(Boolean)
  const favorites = history.favorites.map(path => tools.find(tool => tool.path === path)).filter(Boolean).slice(0, 4)
  if (!recent.length && !favorites.length) return null
  return <section id="recent-tools" className="scroll-mt-24 border-t border-slate-200 py-12 dark:border-slate-800">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="studio-eyebrow">Your workspace</p><h2 className="studio-heading mt-2">Pick up where you left off.</h2></div><Link to="/history" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 dark:text-indigo-400">View history <ArrowRight size={16} /></Link></div>
    <div className="mt-6 grid gap-4 sm:grid-cols-2">{[[Clock3, 'Recently used', recent], [Heart, 'Favorites', favorites]].filter(([, , items]) => items.length).map(([Icon, title, items]) => <div key={title} className="studio-card p-5"><h3 className="flex items-center gap-2 text-sm font-semibold"><Icon size={17} />{title}</h3><div className="mt-4 grid gap-2">{items.map(tool => <Link key={tool.path} to={tool.path} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-3 hover:border-indigo-400 dark:border-slate-700"><span><span className="block text-sm font-semibold">{tool.name}</span><span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{toolExamples[tool.path]}</span></span><ArrowRight size={16} className="shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" /></Link>)}</div></div>)}</div>
  </section>
}
