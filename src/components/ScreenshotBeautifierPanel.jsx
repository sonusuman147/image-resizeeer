import { beautifyPresets } from '../utils/screenshotBeautify'

export default function ScreenshotBeautifierPanel({ settings, onChange, preview, onDownload, onBackground, backgroundName, saved, onSave, onDelete, busy }) {
  const change = (key, value) => onChange({ ...settings, [key]: value })
  return <section aria-label="Screenshot beautifier" className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div className="flex flex-wrap gap-2"><label className="text-sm">Presentation preset <select className="studio-input ml-2" defaultValue="" onChange={e => { const next = beautifyPresets[e.target.value] || saved[e.target.value]; if (next) onChange(next) }}><option value="">Custom</option>{Object.keys(beautifyPresets).map(name => <option key={name}>{name}</option>)}{Object.keys(saved).map(name => <option key={name}>{name}</option>)}</select></label><button type="button" className="studio-input text-sm" onClick={onSave}>Save current preset</button>{Object.keys(saved).length > 0 && <button type="button" className="studio-input text-sm" onClick={onDelete}>Delete saved preset</button>}</div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label className="text-sm">Background <select className="studio-input mt-1 w-full" value={settings.background} onChange={e => change('background', e.target.value)}><option value="solid">Solid color</option><option value="gradient">Gradient</option><option value="image">Custom image</option></select></label>
      <label className="text-sm">First color <input type="color" className="ml-2" value={settings.color} onChange={e => change('color', e.target.value)} /></label>
      {settings.background === 'gradient' && <label className="text-sm">Second color <input type="color" className="ml-2" value={settings.color2} onChange={e => change('color2', e.target.value)} /></label>}
      {settings.background === 'image' && <label className="text-sm">Background image <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-xs" onChange={e => { onBackground(e.target.files?.[0]); e.target.value = '' }} />{backgroundName && <span>{backgroundName}</span>}</label>}
      <label className="text-sm">Frame <select className="studio-input mt-1 w-full" value={settings.frame} onChange={e => change('frame', e.target.value)}><option value="none">None</option><option value="browser">Browser window</option><option value="phone">Phone device</option></select></label>
      {settings.frame === 'browser' && <label className="text-sm">Window title <input className="studio-input mt-1 w-full" maxLength="80" value={settings.title} onChange={e => change('title', e.target.value)} /></label>}
      <label className="text-sm">Aspect ratio <select className="studio-input mt-1 w-full" value={settings.aspect} onChange={e => change('aspect', e.target.value)}><option value="original">Natural</option><option value="1:1">Social square · 1:1</option><option value="16:9">Presentation · 16:9</option><option value="4:3">Presentation · 4:3</option><option value="9:16">Story · 9:16</option></select></label>
      {[["padding", "Padding", 0, 300], ["radius", "Rounded corners", 0, 100], ["shadow", "Shadow", 0, 100], ["border", "Border width", 0, 30]].map(([key, label, min, max]) => <label key={key} className="text-sm">{label} <output className="float-right">{settings[key]} px</output><input className="mt-1 w-full accent-indigo-600" type="range" min={min} max={max} value={settings[key]} onChange={e => change(key, Number(e.target.value))} /></label>)}
      <label className="text-sm">Border color <input type="color" className="ml-2" value={settings.borderColor} onChange={e => change('borderColor', e.target.value)} /></label>
    </div>
    {preview && <img className="max-h-96 w-full rounded-lg object-contain" src={preview} alt="Live beautified screenshot preview" />}
    <button type="button" className="studio-button" onClick={onDownload} disabled={busy}>Download beautified PNG</button>
    <p className="text-xs text-slate-500">The original screenshot stays unchanged. Custom background images remain in this browser session and are not saved with presets.</p>
  </section>
}
