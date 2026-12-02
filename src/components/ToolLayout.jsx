import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight } from 'lucide-react'
import ToolHistoryActions from './ToolHistoryActions'
import { useState } from 'react'
import { seoPages } from '../utils/seoPages'

export default function ToolLayout({ tool, children }) {
  const Icon = tool.icon
  const guide = seoPages[tool.path]
  const [panelsOpen, setPanelsOpen] = useState(true)
  return <div className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-8 sm:pt-8">
    <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><Link to="/" className="hover:text-indigo-600">Home</Link><ChevronRight size={15} aria-hidden="true" /><Link to="/#tools" className="hover:text-indigo-600">Tools</Link><ChevronRight size={15} aria-hidden="true" /><span aria-current="page" className="text-slate-900 dark:text-white">{tool.name}</span></nav>
    <div className="mb-9 mt-10 flex items-start gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300"><Icon size={23} /></span><div><h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">{tool.name}</h1><p className="studio-copy mt-2">{tool.description}</p></div></div>
    {children ? <><ToolHistoryActions tool={tool} /><button type="button" className="studio-input mobile-panel-toggle mb-4 w-full items-center justify-center gap-2 font-semibold" aria-expanded={panelsOpen} aria-controls="tool-settings" onClick={() => setPanelsOpen(open => !open)}>{panelsOpen ? 'Hide editing controls' : 'Show editing controls'}</button><div data-tool-workspace data-panels-open={panelsOpen} id="tool-settings">{children}</div>{guide && <section aria-labelledby="tool-guide-heading" className="mt-16 border-t border-slate-200 pt-10 dark:border-slate-700"><h2 id="tool-guide-heading" className="studio-heading">How to use {tool.name}</h2><p className="studio-copy mt-3 max-w-3xl">{guide.intro}</p><ol className="mt-7 grid gap-4 md:grid-cols-3">{guide.steps.map((step, index) => <li key={step} className="studio-card p-5"><span className="studio-eyebrow">Step {index + 1}</span><p className="mt-2 text-sm leading-6">{step}</p></li>)}</ol><h2 className="studio-heading mt-12">Frequently asked questions</h2><div className="mt-5 max-w-3xl divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">{guide.faq.map(([question, answer]) => <details key={question} className="py-4"><summary className="cursor-pointer font-medium">{question}</summary><p className="studio-copy mt-3">{answer}</p></details>)}</div></section>}</> : <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-700 dark:bg-slate-900 sm:p-12"><p className="studio-eyebrow">Coming Soon</p><h2 className="studio-heading mt-3">{tool.name} is on its way.</h2><p className="studio-copy mt-3">Explore the available resize tool while this workspace is being prepared.</p><Link to="/resize" className="studio-button mt-6 inline-flex items-center gap-2">Open Resize <ArrowRight size={16} /></Link></div>}
  </div>
}
