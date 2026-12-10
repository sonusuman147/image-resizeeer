import { Link } from 'react-router-dom'
import { ArrowRight, Download, LockKeyhole, SlidersHorizontal, UploadCloud } from 'lucide-react'
import ToolDirectory from './ToolDirectory'
import RecentTools from './RecentTools'
import { tools } from '../utils/tools'

const popularPaths = ['/resize', '/compress', '/background-remover', '/convert']
const popularTools = popularPaths.map(path => tools.find(tool => tool.path === path))

const questions = [
  { question: 'Are my images uploaded?', answer: 'No. Your image is processed in your browser and never sent to a PixelFit server.' },
  { question: 'Which image files can I use?', answer: 'Supported input types and size limits vary by tool and browser. Each upload area lists its accepted formats.' },
  { question: 'What can I download?', answer: 'Most image tools export PNG, JPG, or WebP. Image to PDF and batch processing also provide PDF and ZIP downloads.' },
]

export default function StudioHome() {
  return (
    <>
      <section className="studio-hero relative isolate overflow-hidden rounded-[2rem] border border-indigo-100 bg-white px-6 py-16 shadow-sm dark:border-indigo-400/15 dark:bg-slate-900 sm:px-12 sm:py-20 lg:px-16 lg:py-24">
        <div aria-hidden="true" className="studio-hero-pattern absolute inset-0 -z-10" />
        <div aria-hidden="true" className="absolute -right-20 -top-24 -z-10 h-80 w-80 rounded-full bg-indigo-300/35 blur-3xl dark:bg-indigo-500/20" />
        <div className="max-w-3xl">
          <p className="studio-eyebrow">PixelFit Studio · Your creative workspace</p>
          <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.07] tracking-tight text-slate-950 dark:text-white sm:text-6xl lg:text-7xl">Make every image <span className="studio-gradient-text">work beautifully.</span></h1>
          <p className="mt-7 max-w-2xl text-base leading-8 text-slate-600 dark:text-slate-300 sm:text-lg">Resize, refine, and export with a complete image toolkit. Everything happens right in your browser.</p>
          <div className="mt-9 flex flex-wrap items-center gap-4"><Link to="/resize" className="studio-button inline-flex items-center gap-2 shadow-lg shadow-indigo-500/20">Start editing <ArrowRight size={18} aria-hidden="true" /></Link><a href="#tools" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-slate-700 transition-colors hover:text-indigo-600 dark:text-slate-200 dark:hover:text-indigo-300">Explore all tools <ArrowRight size={16} aria-hidden="true" /></a></div>
        </div>
      </section>

      <section aria-labelledby="popular-heading" className="py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="studio-eyebrow">Get started</p><h2 id="popular-heading" className="studio-heading mt-2">Popular tools</h2></div><a href="#tools" className="text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">Browse the full toolkit</a></div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{popularTools.map(tool => <Link key={tool.path} to={tool.path} className="studio-card studio-popular-card group flex min-h-48 flex-col p-6"><span className="studio-tool-icon"><tool.icon size={23} strokeWidth={1.8} aria-hidden="true" /></span><span className="mt-7 font-display text-lg font-semibold text-slate-950 dark:text-white">{tool.name}</span><span className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{tool.description}</span><ArrowRight size={17} className="mt-auto self-end text-indigo-600 transition-transform group-hover:translate-x-1 dark:text-indigo-300" aria-hidden="true" /></Link>)}</div>
      </section>

      <RecentTools />
      <ToolDirectory />

      <section id="privacy" className="scroll-mt-24 rounded-3xl border border-indigo-100 bg-indigo-50/70 px-6 py-10 dark:border-indigo-400/20 dark:bg-indigo-400/5 sm:px-10 sm:py-12">
        <div className="flex max-w-2xl items-start gap-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300"><LockKeyhole size={23} /></span>
          <div><p className="studio-eyebrow">Private by design</p><h2 className="studio-heading mt-2">Your images stay yours.</h2><p className="studio-copy mt-3">Processing happens on your device. Recent tools and download details stay in local browser storage, which you can clear. Image content is saved only if you opt in on the History page.</p></div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 py-20 sm:py-24">
        <p className="studio-eyebrow">How it works</p><h2 className="studio-heading mt-2">From upload to ready in moments.</h2>
        <div className="mt-9 grid gap-6 sm:grid-cols-3">
          {[[UploadCloud, 'Choose an image', 'Drag in a file, browse, or paste from your clipboard.'], [SlidersHorizontal, 'Make it fit', 'Enter dimensions or choose a platform preset, then preview the result.'], [Download, 'Take it with you', 'Choose PNG, JPG, or WEBP and download your image.']].map(([Icon, title, detail], index) =>
            <div key={title} className="border-t border-slate-200 pt-5 dark:border-slate-700"><div className="mb-5 flex items-center justify-between text-indigo-600 dark:text-indigo-400"><Icon size={22} strokeWidth={1.8} /><span className="text-xs font-mono text-slate-600 dark:text-slate-400">0{index + 1}</span></div><h3 className="font-semibold text-slate-900 dark:text-white">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{detail}</p></div>
          )}
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 border-t border-slate-200 py-20 dark:border-slate-700 sm:py-24">
        <p className="studio-eyebrow">FAQ</p><h2 className="studio-heading mt-2">Good to know.</h2>
        <div className="mt-8 max-w-3xl divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">
          {questions.map(item => <details key={item.question} className="group py-5"><summary className="cursor-pointer list-none pr-8 font-medium text-slate-900 dark:text-white marker:hidden">{item.question}<span className="float-right text-indigo-600 group-open:rotate-45">+</span></summary><p className="studio-copy mt-3 max-w-2xl">{item.answer}</p></details>)}
        </div>
      </section>
    </>
  )
}
