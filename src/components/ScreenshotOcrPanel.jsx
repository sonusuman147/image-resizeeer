import { ocrLanguages } from '../utils/screenshotOcr'

export default function ScreenshotOcrPanel({ language, onLanguage, onRecognize, busy, progress, lines, selectedId, onSelect, onCorrect, onCopySelected, onCopyAll }) {
  const selected = lines.find(line => line.id === selectedId)
  return <section aria-label="Screenshot text recognition" className="studio-card space-y-3 p-3">
    <h2 className="font-display font-semibold">Recognized text</h2>
    <label className="block text-sm">Language<select className="studio-input mt-1 w-full" value={language} onChange={e => onLanguage(e.target.value)} disabled={busy}>{Object.entries(ocrLanguages).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
    <button type="button" className="studio-button w-full text-sm" onClick={onRecognize} disabled={busy}>{busy ? 'Recognizing…' : 'Recognize screenshot text'}</button>
    <p className="text-xs text-slate-500">Recognition runs locally. English data loads on demand; Hindi and Odia packs download only if selected. Check low-confidence results.</p>
    {progress && <p role="status" className="text-xs text-indigo-600 dark:text-indigo-300">{progress}</p>}
    {lines.length > 0 && <><div className="flex flex-wrap gap-2"><button type="button" className="studio-input text-xs" onClick={onCopySelected} disabled={!selected}>Copy selected</button><button type="button" className="studio-input text-xs" onClick={onCopyAll}>Copy all text</button></div>
      <ol className="max-h-72 space-y-2 overflow-y-auto">{lines.map(line => <li key={line.id}><button type="button" className={`w-full rounded-lg border p-2 text-left text-xs ${selectedId === line.id ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950' : 'border-slate-200 dark:border-slate-700'}`} aria-pressed={selectedId === line.id} onClick={() => onSelect(line.id)}><span className="block break-words font-medium">{line.text}</span><span className="text-slate-500">Confidence {line.confidence}% · {line.words.length} words</span><span className="mt-1 flex flex-wrap gap-1 text-slate-500">{line.words.map((word, index) => <span key={index} title={`${word.confidence}% confidence`} className="rounded bg-slate-100 px-1 dark:bg-slate-800">{word.text}</span>)}</span></button></li>)}</ol>
      {selected && <label className="block text-sm">Correct selected line<textarea className="studio-input mt-1 w-full" rows="3" value={selected.text} onChange={e => onCorrect(selected.id, e.target.value)} /></label>}</>}
  </section>
}
