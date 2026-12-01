import { Link } from 'react-router-dom'
import { ArrowRight, Clock3, Heart } from 'lucide-react'
import { useLocalHistory } from '../hooks/useLocalHistory'
import { tools } from '../utils/tools'

export default function RecentTools() {
  const history = useLocalHistory()
  const recent = history.visits.slice(0, 4).map(visit => tools.find(tool => tool.path === visit.path)).filter(Boolean)
  const favorites = history.favorites.map(path => tools.find(tool => tool.path === path)).filter(Boolean).slice(0, 4)
  if (!recent.length && !favorites.length) return null
  return <section id="recent-tools" className="scroll-mt-24 border-t border-slate-200 py-12 dark:border-slate-800"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="studio-eyebrow">Your workspace</p><h2 className="studio-heading mt-2">Pick up where you left off.</h2></div><Link to="/history" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 dark:text-indigo-400">View history <ArrowRight size={16} /></Link></div><div className="mt-6 grid gap-3 sm:grid-cols-2">{recent.length > 0 && <div className="studio-card p-5"><h3 className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={17} />Recently used</h3><div className="mt-3 flex flex-wrap gap-2">{recent.map(tool => <Link key={tool.path} to={tool.path} className="rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-indigo-400 dark:border-slate-700">{tool.name}</Link>)}</div></div>}{favorites.length > 0 && <div className="studio-card p-5"><h3 className="flex items-center gap-2 text-sm font-semibold"><Heart size={17} />Favorites</h3><div className="mt-3 flex flex-wrap gap-2">{favorites.map(tool => <Link key={tool.path} to={tool.path} className="rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-indigo-400 dark:border-slate-700">{tool.name}</Link>)}</div></div>}</div></section>
}
