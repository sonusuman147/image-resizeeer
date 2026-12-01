import { RESIZE_MODES, SIZE_UNITS } from '../utils/resizeSettings'

export const FORMATS = [
  { label: 'PNG', mime: 'image/png', ext: 'png' },
  { label: 'JPG', mime: 'image/jpeg', ext: 'jpg' },
  { label: 'WEBP', mime: 'image/webp', ext: 'webp' },
]

export default function ResizePanel({
  width, height, unit, dpi, lockRatio, mode, background, format, quality,
  onWidthChange, onHeightChange, onUnitChange, onDpiChange, onLockToggle,
  onModeChange, onBackgroundChange, onFormatChange, onQualityChange, onReset,
}) {
  return <div className="glass rounded-3xl p-6 md:p-7 space-y-6">
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-lg font-semibold">Resize settings</h2>
      <button type="button" onClick={onReset} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Reset</button>
    </div>
    <label className="block text-sm font-medium">Size unit
      <select value={unit} onChange={event => onUnitChange(event.target.value)} className="studio-input mt-2 w-full">
        {SIZE_UNITS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
    {['in', 'cm', 'mm'].includes(unit) && <label className="block text-sm font-medium">DPI
      <input type="number" min="1" max="1200" step="1" value={dpi} onChange={event => onDpiChange(event.target.value)} className="studio-input mt-2 w-full" />
      <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">Used to convert physical dimensions to pixels. Image files may not store DPI metadata.</span>
    </label>}
    <div className="grid grid-cols-2 gap-3">
      <label className="block text-sm font-medium">Width
        <input type="number" min="0.01" step="any" value={width} onChange={event => onWidthChange(event.target.value)} className="studio-input mt-2 w-full font-mono" />
      </label>
      <label className="block text-sm font-medium">Height
        <input type="number" min="0.01" step="any" value={height} onChange={event => onHeightChange(event.target.value)} className="studio-input mt-2 w-full font-mono" />
      </label>
    </div>
    <button type="button" aria-pressed={lockRatio} onClick={onLockToggle} className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400">
      <span aria-hidden="true" className={`relative h-5 w-9 rounded-full ${lockRatio ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}><span className={`absolute top-1 h-3 w-3 rounded-full bg-white transition-all ${lockRatio ? 'left-5' : 'left-1'}`} /></span>
      Lock aspect ratio
    </button>
    <fieldset>
      <legend className="mb-3 text-sm font-semibold">Resize mode</legend>
      <div className="grid grid-cols-3 gap-2">{RESIZE_MODES.map(option =>
        <label key={option.value} className={`cursor-pointer rounded-xl border px-2 py-3 text-center text-sm font-medium focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-600 ${mode === option.value ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'}`}>
          <input type="radio" name="resize-mode" value={option.value} checked={mode === option.value} onChange={() => onModeChange(option.value)} className="sr-only" />{option.label}
        </label>
      )}</div>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{RESIZE_MODES.find(option => option.value === mode)?.description}</p>
    </fieldset>
    <label className="flex items-center justify-between gap-3 text-sm font-medium">Background color
      <input aria-label="Background color" type="color" value={background} onChange={event => onBackgroundChange(event.target.value)} className="h-10 w-14 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-1 dark:border-slate-700" />
    </label>
    <fieldset><legend className="mb-3 text-sm font-semibold">Output format</legend><div className="flex gap-2">{FORMATS.map(option =>
      <label key={option.mime} className={`flex-1 cursor-pointer rounded-xl border py-2 text-center text-sm font-medium focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-600 ${format.mime === option.mime ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 dark:border-slate-700'}`}>
        <input type="radio" name="output-format" value={option.mime} checked={format.mime === option.mime} onChange={() => onFormatChange(option)} className="sr-only" />{option.label}
      </label>
    )}</div></fieldset>
    {format.mime !== 'image/png' && <label className="block text-sm font-medium">Quality <span className="float-right font-mono text-indigo-600 dark:text-indigo-400">{Math.round(quality * 100)}%</span>
      <input type="range" min="0.4" max="1" step="0.01" value={quality} onChange={event => onQualityChange(Number(event.target.value))} className="mt-3 w-full" />
    </label>}
  </div>
}
