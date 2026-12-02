import { useMemo, useState } from 'react'
import { ExternalLink, Search, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { infoPages, ISSUES_URL, NEW_ISSUE_URL, REPOSITORY_URL } from '../utils/infoPages'
import { seoPages } from '../utils/seoPages'
import { tools } from '../utils/tools'

const external = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:text-indigo-300 dark:hover:bg-indigo-500/10'

function RepositoryLinks({ contact = false }) {
  return <div className="flex flex-wrap gap-3"><a href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer" className={external}>GitHub repository <ExternalLink size={15} aria-hidden="true" /></a><a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className={external}>View issues <ExternalLink size={15} aria-hidden="true" /></a>{contact && <a href={NEW_ISSUE_URL} target="_blank" rel="noopener noreferrer" className={external}>Open an issue or share feedback <ExternalLink size={15} aria-hidden="true" /></a>}</div>
}

function HelpDirectory() {
  const [query, setQuery] = useState('')
  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return tools.filter(tool => {
      const guide = seoPages[tool.path]
      const haystack = [tool.name, tool.description, tool.group, guide?.intro, ...(guide?.steps || []), ...(guide?.faq || []).flat()].join(' ').toLocaleLowerCase()
      return !term || haystack.includes(term)
    })
  }, [query])
  return <section aria-labelledby="help-directory-title" className="mt-12"><h2 id="help-directory-title" className="studio-heading">Tool guides</h2><p className="studio-copy mt-2">Search tool names, tasks, and common questions.</p><div className="relative mt-5 max-w-xl"><Search size={19} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label="Search help documentation" placeholder="Search help, e.g. DPI or transparent background" className="studio-input w-full pl-11 pr-12" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear help search" className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X size={18} /></button>}</div><p role="status" aria-live="polite" className="mt-3 text-sm text-slate-500 dark:text-slate-400">{matches.length} {matches.length === 1 ? 'guide' : 'guides'} found</p>{matches.length ? <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{matches.map(tool => { const guide = seoPages[tool.path]; return <li key={tool.path} className="studio-card p-5"><p className="studio-eyebrow">{tool.group}</p><h3 className="mt-2 text-lg font-semibold"><Link to={`${tool.path}#tool-guide-heading`} className="text-indigo-700 hover:underline dark:text-indigo-300">{tool.name}</Link></h3><p className="studio-copy mt-2">{guide?.intro || tool.description}</p><Link to={`${tool.path}#tool-guide-heading`} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">Read guide →</Link></li> })}</ul> : <p className="studio-card mt-5 p-5 text-sm">No guides match “{query}”. Try another term or browse all tools.</p>}</section>
}

export default function InformationPage({ path }) {
  const page = infoPages[path]
  return <div className="mx-auto max-w-6xl px-5 pb-20 pt-8 sm:px-8"><nav aria-label="Breadcrumb" className="text-sm text-slate-500 dark:text-slate-400"><Link to="/" className="hover:text-indigo-600">Home</Link><span aria-hidden="true" className="mx-2">/</span><span aria-current="page" className="text-slate-900 dark:text-white">{page.title}</span></nav><article className="mt-9"><header className="max-w-3xl"><p className="studio-eyebrow">PixelFit Studio</p><h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">{page.title}</h1><p className="studio-copy mt-4 text-base">{page.intro}</p></header>{page.sections?.length > 0 && <div className="mt-10 max-w-3xl space-y-9">{page.sections.map(section => <section key={section.heading} aria-labelledby={`info-${section.heading.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}><h2 id={`info-${section.heading.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className="font-display text-xl font-semibold">{section.heading}</h2>{section.paragraphs.map(text => <p key={text} className="studio-copy mt-3">{text}</p>)}</section>)}</div>}{page.faq && <section aria-labelledby="faq-list-title" className="mt-10 max-w-3xl"><h2 id="faq-list-title" className="studio-heading">Common questions</h2><div className="mt-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">{page.faq.map(([question, answer]) => <details key={question} className="py-4"><summary className="cursor-pointer font-medium">{question}</summary><p className="studio-copy mt-3">{answer}</p></details>)}</div></section>}{path === '/help' && <HelpDirectory />}{path === '/privacy' && <p className="mt-10 text-sm"><Link to="/history" className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300">Manage local history and saved outputs →</Link></p>}{path === '/faq' && <p className="mt-8 text-sm"><Link to="/help" className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300">Search all tool guides →</Link></p>}{['/about', '/contact', '/terms', '/help'].includes(path) && <section aria-label="Project links" className="mt-12 max-w-3xl border-t border-slate-200 pt-8 dark:border-slate-700"><h2 className="mb-4 font-display text-xl font-semibold">Project and support</h2><RepositoryLinks contact={path === '/contact' || path === '/help'} /></section>}</article></div>
}
