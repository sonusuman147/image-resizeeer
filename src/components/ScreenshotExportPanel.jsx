export default function ScreenshotExportPanel({ settings, onChange, onPrepare, onDownload, onCopy, onShare, preview, estimate, actual, progress, busy, canRegion }) {
  const change = (key, value) => onChange({ ...settings, [key]: value })
  return <section aria-label="Screenshot export" className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label className="text-sm">Format<select className="studio-input mt-1 w-full" value={settings.format} onChange={e => change('format', e.target.value)}><option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option><option value="pdf">PDF</option></select></label>
      <label className="text-sm">Filename<input className="studio-input mt-1 w-full" value={settings.filename} onChange={e => change('filename', e.target.value)} maxLength="160" /></label>
      <label className="text-sm">Resolution<select className="studio-input mt-1 w-full" value={settings.scale} onChange={e => change('scale', Number(e.target.value))}><option value="0.5">50%</option><option value="1">Original · 100%</option><option value="2">200%</option></select></label>
      {(settings.format === 'jpeg' || settings.format === 'webp') && <label className="text-sm">Quality <output>{settings.quality}%</output><input aria-label="Export quality" type="range" className="mt-1 w-full" min="10" max="100" value={settings.quality} onChange={e => change('quality', Number(e.target.value))} /></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.beautify} onChange={e => change('beautify', e.target.checked)} />Use beautifier layout</label>
      {settings.format === 'png' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.transparent} onChange={e => change('transparent', e.target.checked)} />Transparent background</label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.privacySafe} onChange={e => change('privacySafe', e.target.checked)} />Privacy-safe flattening</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.region} disabled={!canRegion} onChange={e => change('region', e.target.checked)} />Selected region only</label>
    </div>
    {estimate != null && <p className="text-xs">Estimated size: {estimate} · Actual size: {actual || 'prepare to calculate'}</p>}
    {preview && <img className="max-h-64 w-full rounded-lg object-contain" src={preview} alt="Final export preview" />}
    <div className="flex flex-wrap gap-2"><button type="button" className="studio-button" onClick={onPrepare} disabled={busy}>Prepare export</button><button type="button" className="studio-input" onClick={onDownload} disabled={busy || !actual}>Download</button><button type="button" className="studio-input" onClick={onCopy} disabled={busy || !actual}>Copy image</button><button type="button" className="studio-input" onClick={onShare} disabled={busy || !actual}>Share</button></div>
    {progress && <p role="status" className="text-xs">{progress}</p>}
    <p className="text-xs text-slate-500">Export flattens all visible edits. JPEG and PDF use an opaque background; clipboard and sharing depend on browser support.</p>
  </section>
}
