import { Aperture, ArrowRight, Menu } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useState } from 'react'
import { tools } from '../utils/tools'

export default function Header({ theme, onThemeChange }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return <header className="border-b border-slate-200/80 bg-white/90 dark:border-slate-800 dark:bg-slate-950/90">
    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
      <Link to="/" className="flex min-w-0 shrink items-center gap-2 font-display text-base font-semibold tracking-tight text-slate-950 dark:text-white sm:shrink-0 sm:gap-2.5 sm:text-lg" aria-label="PixelFit Studio home">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><Aperture size={21} strokeWidth={2} /></span>
        <span className="whitespace-nowrap">PixelFit <span className="text-indigo-600 dark:text-indigo-400">Studio</span></span>
      </Link>
      <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex" aria-label="Main navigation"><Link to="/#tools" className="hover:text-indigo-600">Tools</Link><NavLink to="/resize" className={({ isActive }) => isActive ? 'text-indigo-600 dark:text-indigo-400' : 'hover:text-indigo-600'}>Resize</NavLink><NavLink to="/history" className={({ isActive }) => isActive ? 'text-indigo-600 dark:text-indigo-400' : 'hover:text-indigo-600'}>History</NavLink><Link to="/#how-it-works" className="hover:text-indigo-600">How it works</Link><Link to="/#privacy" className="hover:text-indigo-600">Privacy</Link></nav>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2"><label className="theme-control"><span className="sr-only">Appearance</span><select aria-label="Appearance" value={theme} onChange={event => onThemeChange(event.target.value)}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><Link to="/resize" className="studio-button hidden items-center gap-1.5 lg:inline-flex">Open editor <ArrowRight size={15} /></Link><button type="button" className="studio-icon-button md:hidden" onClick={() => setMenuOpen(open => !open)} aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="mobile-navigation"><Menu size={21} /></button></div>
    </div>
    {menuOpen && <nav id="mobile-navigation" aria-label="Mobile navigation" className="max-h-[min(65dvh,30rem)] overflow-y-auto border-t border-slate-200 px-5 py-4 dark:border-slate-800 md:hidden"><div className="mx-auto grid max-w-6xl grid-cols-2 gap-2"><Link to="/" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium">Home</Link><Link to="/#tools" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium">All tools</Link><Link to="/history" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium">History</Link>{tools.map(tool => <NavLink key={tool.path} to={tool.path} onClick={() => setMenuOpen(false)} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-indigo-50 font-semibold text-indigo-600 dark:bg-indigo-400/10' : 'text-slate-600 dark:text-slate-300'}`}>{tool.name}</NavLink>)}</div></nav>}
  </header>
}
