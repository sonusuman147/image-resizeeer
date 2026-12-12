import PreviewCompare from './PreviewCompare'

export default function ScreenshotOcrEditPanel({ edit, onChange, onCover, onAddText, sampling, onSample, originalUrl, editedUrl, dimensions, onRefresh }) {
  return <section aria-label="OCR-assisted text editing" className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"><strong>Modified screenshot.</strong> Replacement text is a separate editable layer for design work. Font and color estimates are approximate; background cleanup needs manual review. Do not present the result as an original record.</div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-sm sm:col-span-2 lg:col-span-3">Replacement text<textarea className="studio-input mt-1 w-full" rows="2" value={edit.text} onChange={e => onChange('text', e.target.value)} /></label>
      <label className="text-sm">Approximate font<select className="studio-input mt-1 w-full" value={edit.fontFamily} onChange={e => onChange('fontFamily', e.target.value)}>{['Arial', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New', 'Impact'].map(font => <option key={font}>{font}</option>)}</select></label>
      <label className="text-sm">Font size<input className="studio-input mt-1 w-full" type="number" min="8" max="400" value={edit.fontSize} onChange={e => onChange('fontSize', Number(e.target.value))} /></label>
      <label className="text-sm">Letter spacing<input className="studio-input mt-1 w-full" type="number" min="-10" max="100" value={edit.letterSpacing} onChange={e => onChange('letterSpacing', Number(e.target.value))} /></label>
      <label className="text-sm">Text color <input type="color" value={edit.color} onChange={e => onChange('color', e.target.value)} /></label>
      <label className="text-sm">Cleanup color <input type="color" value={edit.background} onChange={e => onChange('background', e.target.value)} /></label>
      <label className="text-sm">Alignment<select className="studio-input mt-1 w-full" value={edit.align} onChange={e => onChange('align', e.target.value)}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
      <label className="text-sm">X position<input className="studio-input mt-1 w-full" type="number" value={edit.x} onChange={e => onChange('x', Number(e.target.value))} /></label>
      <label className="text-sm">Y position<input className="studio-input mt-1 w-full" type="number" value={edit.y} onChange={e => onChange('y', Number(e.target.value))} /></label>
      <label className="text-sm">Rotation<input className="studio-input mt-1 w-full" type="number" min="-360" max="360" value={edit.rotation} onChange={e => onChange('rotation', Number(e.target.value))} /></label>
    </div>
    <div className="flex flex-wrap gap-2"><button type="button" className="studio-input text-sm" aria-pressed={sampling === 'background'} onClick={() => onSample(sampling === 'background' ? '' : 'background')}>Sample cleanup color</button><button type="button" className="studio-input text-sm" aria-pressed={sampling === 'text'} onClick={() => onSample(sampling === 'text' ? '' : 'text')}>Sample text color</button><button type="button" className="studio-input text-sm" onClick={onCover}>Cover original text region</button><button type="button" className="studio-button text-sm" onClick={onAddText}>Add replacement text layer</button></div>
    <p className="text-xs text-slate-500">Sample a pixel on the screenshot, then adjust the color manually. Covering works best on flat backgrounds. Open Text or Layers to edit, move, rotate, or remove the added layer.</p>
    {editedUrl && <div className="space-y-2"><button type="button" className="studio-input text-xs" onClick={onRefresh}>Refresh comparison</button><PreviewCompare originalUrl={originalUrl} resizedUrl={editedUrl} originalDims={dimensions} resizedDims={dimensions} /></div>}
  </section>
}
