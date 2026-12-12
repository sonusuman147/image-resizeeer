import { fontCategories } from '../utils/screenshotText'

export default function ScreenshotTextPanel({ style, onChange, onAdd, onFontUpload, customFonts, selectedText }) {
  const category = Object.entries(fontCategories).find(([, families]) => families.includes(style.fontFamily))?.[0] || 'Local fonts'
  const fonts = category === 'Local fonts' ? customFonts.map(item => item.family) : fontCategories[category]
  return <section aria-label="Text properties" className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div className="flex flex-wrap items-center gap-2"><button type="button" className="studio-button" onClick={onAdd}>Add text box</button><span className="text-xs text-slate-500">{selectedText ? 'Editing selected text box' : 'Settings for the next text box'}</span></div>
    <label className="block text-sm">Text<textarea className="studio-input mt-1 w-full" rows="2" maxLength="1000" value={style.text} onChange={e => onChange('text', e.target.value)} /></label>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-sm">Font category<select className="studio-input mt-1 w-full" value={category} onChange={e => { const family = e.target.value === 'Local fonts' ? customFonts[0]?.family : fontCategories[e.target.value][0]; if (family) onChange('fontFamily', family) }}><option>Sans serif</option><option>Serif</option><option>Monospace</option><option>Display</option>{customFonts.length > 0 && <option>Local fonts</option>}</select></label>
      <label className="text-sm">Font family<select className="studio-input mt-1 w-full" value={style.fontFamily} onChange={e => onChange('fontFamily', e.target.value)}>{fonts.map(font => <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>)}</select></label>
      <label className="text-sm">Font size<input className="studio-input mt-1 w-full" type="number" min="8" max="400" value={style.fontSize} onChange={e => onChange('fontSize', Number(e.target.value))} /></label>
      <label className="text-sm">Font weight<select className="studio-input mt-1 w-full" value={style.weight} onChange={e => onChange('weight', Number(e.target.value))}>{[100, 200, 300, 400, 500, 600, 700, 800, 900].map(weight => <option key={weight} value={weight}>{weight}</option>)}</select></label>
      <label className="text-sm">Color <input type="color" value={style.color} onChange={e => onChange('color', e.target.value)} /></label>
      <label className="text-sm">Outline color <input type="color" value={style.outline} onChange={e => onChange('outline', e.target.value)} /></label>
      <label className="text-sm">Outline width<input className="studio-input mt-1 w-full" type="number" min="0" max="20" value={style.outlineWidth} onChange={e => onChange('outlineWidth', Number(e.target.value))} /></label>
      <label className="text-sm">Letter spacing (px)<input className="studio-input mt-1 w-full" type="number" min="-10" max="100" value={style.letterSpacing} onChange={e => onChange('letterSpacing', Number(e.target.value))} /></label>
      <label className="text-sm">Line spacing<input className="studio-input mt-1 w-full" type="number" min="0.5" max="4" step="0.1" value={style.lineSpacing} onChange={e => onChange('lineSpacing', Number(e.target.value))} /></label>
      <label className="text-sm">Alignment<select className="studio-input mt-1 w-full" value={style.align} onChange={e => onChange('align', e.target.value)}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option><option value="justify">Justify</option></select></label>
      <label className="text-sm">Rotation (degrees)<input className="studio-input mt-1 w-full" type="number" min="-360" max="360" value={style.rotation} onChange={e => onChange('rotation', Number(e.target.value))} /></label>
      <label className="text-sm">Opacity<input className="mt-1 w-full" type="range" min="10" max="100" value={style.opacity} onChange={e => onChange('opacity', Number(e.target.value))} /></label>
    </div>
    <div className="flex flex-wrap gap-3 text-sm">{[['bold', 'Bold'], ['italic', 'Italic'], ['underline', 'Underline'], ['strike', 'Strikethrough'], ['shadow', 'Shadow']].map(([key, label]) => <label key={key} className="inline-flex items-center gap-1"><input type="checkbox" checked={style[key]} onChange={e => onChange(key, e.target.checked)} />{label}</label>)}</div>
    <div className="flex flex-wrap items-center gap-3"><label className="studio-input cursor-pointer text-sm">Upload local font<input type="file" accept=".ttf,.otf,.woff,.woff2" className="sr-only" onChange={e => { onFontUpload(e.target.files?.[0]); e.target.value = '' }} /></label><span className="text-xs text-slate-500">TTF, OTF, WOFF, or WOFF2 · 5 MB max · used only in this session</span></div>
    <div aria-label="Font preview" className="rounded-lg bg-slate-100 p-3 text-slate-900 dark:bg-slate-800 dark:text-white" style={{ fontFamily: style.fontFamily, fontSize: Math.min(style.fontSize, 48), fontWeight: style.weight, fontStyle: style.italic ? 'italic' : 'normal' }}>{style.text || 'Your text preview'}</div>
    <p className="text-xs text-slate-500">Double click text on the canvas to edit it directly. Drag to move; use handles to resize or rotate. Text stays editable until export.</p>
  </section>
}
