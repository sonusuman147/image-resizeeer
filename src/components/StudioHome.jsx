import { Link } from 'react-router-dom'
import { ArrowRight, Download, LockKeyhole, SlidersHorizontal, UploadCloud } from 'lucide-react'
import ToolDirectory from './ToolDirectory'
import RecentTools from './RecentTools'

const questions = [
  { question: 'Are my images uploaded?', answer: 'No. Your image is processed in your browser and never sent to a PixelFit server.' },
  { question: 'Which image files can I use?', answer: 'Supported input types and size limits vary by tool and browser. Each upload area lists its accepted formats.' },
  { question: 'What can I download?', answer: 'Most image tools export PNG, JPG, or WebP. Image to PDF and batch processing also provide PDF and ZIP downloads.' },
]

export default function StudioHome() {
  return (
    <>
      <section className="studio-hero mx-auto max-w-3xl pt-16 pb-14 text-center sm:pt-24 sm:pb-20">
        <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-indigo-600 dark:text-indigo-400">PixelFit Studio</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-6xl">
          Every image, just right.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg">
          Resize images for any destination, preview the result, and export in the format you need. All in your browser.
        </p>
        <Link to="/resize" className="studio-button mt-8 inline-flex items-center gap-2">Start editing <ArrowRight size={17} /></Link>
      </section>

      <ToolDirectory />
      <RecentTools />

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
