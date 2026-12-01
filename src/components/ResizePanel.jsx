const FORMATS = [
  { label: 'PNG', mime: 'image/png', ext: 'png' },
  { label: 'JPG', mime: 'image/jpeg', ext: 'jpg' },
  { label: 'WEBP', mime: 'image/webp', ext: 'webp' },
]

export default function ResizePanel({
  width,
  height,
  lockRatio,
  format,
  quality,
  onWidthChange,
  onHeightChange,
  onLockToggle,
  onFormatChange,
  onQualityChange,
}) {
  return (
    <div className="glass rounded-3xl p-6 md:p-7 space-y-6">
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-ink/40 dark:text-white/30 mb-3">
          Custom dimensions
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-ink/50 dark:text-white/40">Width (px)</span>
            <input
              type="number"
              min="1"
              max="16384"
              step="1"
              value={width}
              onChange={(e) => onWidthChange(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-indigo-100 dark:border-white/10 bg-white/80 dark:bg-white/5 px-3 py-2 font-mono text-sm focus:border-indigo-400 outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink/50 dark:text-white/40">Height (px)</span>
            <input
              type="number"
              min="1"
              max="16384"
              step="1"
              value={height}
              onChange={(e) => onHeightChange(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-indigo-100 dark:border-white/10 bg-white/80 dark:bg-white/5 px-3 py-2 font-mono text-sm focus:border-indigo-400 outline-none"
            />
          </label>
        </div>

        <button
          onClick={onLockToggle}
          className="mt-3 flex items-center gap-2 text-sm font-medium text-indigo-500 hover:text-indigo-600"
        >
          <span
            className={`w-8 h-4 rounded-full relative transition-colors ${lockRatio ? 'bg-indigo-500' : 'bg-ink/15 dark:bg-white/15'}`}
          >
            <span
              className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${lockRatio ? 'left-4' : 'left-0.5'}`}
            />
          </span>
          Lock aspect ratio
        </button>
      </div>

      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-ink/40 dark:text-white/30 mb-3">
          Output format
        </p>
        <div className="flex gap-2">
          {FORMATS.map((f) => (
            <button
              key={f.mime}
              onClick={() => onFormatChange(f)}
              className={`flex-1 py-2 rounded-xl text-sm font-medium border transition-all ${
                format.mime === f.mime
                  ? 'bg-gradient-to-br from-indigo-500 to-cobalt-500 text-white border-transparent shadow-glass'
                  : 'border-white/60 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:border-indigo-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {format.mime !== 'image/png' && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-mono uppercase tracking-wider text-ink/40 dark:text-white/30">Quality</p>
            <span className="text-xs font-mono text-indigo-500">{Math.round(quality * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.4"
            max="1"
            step="0.01"
            value={quality}
            onChange={(e) => onQualityChange(Number(e.target.value))}
            className="w-full"
          />
        </div>
      )}
    </div>
  )
}

export { FORMATS }
