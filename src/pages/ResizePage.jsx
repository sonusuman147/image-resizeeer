import { useEffect, useMemo, useRef, useState } from 'react'
import UploadZone from '../components/UploadZone'
import { clearWorkspaceImage } from '../utils/uploadWorkspace'
import PresetGrid from '../components/PresetGrid'
import ResizePanel, { FORMATS } from '../components/ResizePanel'
import PreviewCompare from '../components/PreviewCompare'
import { loadImage, resizeToBlob, formatBytes, downloadBlob, validDimensions } from '../utils/resizeImage'
import { fromPixels, toPixels } from '../utils/resizeSettings'

export default function ResizePage() {
  const generation = useRef(0)
  const mounted = useRef(true)
  const result = useRef(null)
  const toastTimer = useRef(null)
  const errorTimer = useRef(null)
  const originalObjectUrl = useRef(null)
  const resizedObjectUrl = useRef(null)
  const previewObjectUrl = useRef(null)
  useEffect(() => {
    mounted.current = true
    return () => {
    mounted.current = false
    generation.current++
    clearTimeout(toastTimer.current)
    clearTimeout(errorTimer.current)
    if (originalObjectUrl.current) URL.revokeObjectURL(originalObjectUrl.current)
    if (resizedObjectUrl.current) URL.revokeObjectURL(resizedObjectUrl.current)
    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current)
    }
  }, [])
  const [file, setFile] = useState(null)
  const [uploadError, setUploadError] = useState(null)
  const [imgEl, setImgEl] = useState(null)
  const [originalUrl, setOriginalUrl] = useState(null)
  const [originalDims, setOriginalDims] = useState({ width: 0, height: 0 })

  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [lockRatio, setLockRatio] = useState(true)
  const [unit, setUnit] = useState('px')
  const [dpi, setDpi] = useState('300')
  const [mode, setMode] = useState('fit')
  const [background, setBackground] = useState('#ffffff')
  const [previewUrl, setPreviewUrl] = useState(null)
  const [format, setFormat] = useState(FORMATS[0])
  const [quality, setQuality] = useState(0.9)
  const [activePreset, setActivePreset] = useState(null)

  const [resizedUrl, setResizedUrl] = useState(null)
  const [resizedBlob, setResizedBlob] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [toast, setToast] = useState(null)
  const [renameValue, setRenameValue] = useState('resized-image')

  const ratio = originalDims.width && originalDims.height ? originalDims.width / originalDims.height : 1
  const validDpi = Number.isInteger(Number(dpi)) && Number(dpi) >= 1 && Number(dpi) <= 1200
  const settingsValid = validDimensions(width, height) && validDpi
  const displayedWidth = fromPixels(width, unit, Number(dpi), originalDims.width)
  const displayedHeight = fromPixels(height, unit, Number(dpi), originalDims.height)

  useEffect(() => {
    if (!imgEl || !settingsValid) {
      if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current)
      previewObjectUrl.current = null
      setPreviewUrl(null)
      return
    }
    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current)
    previewObjectUrl.current = null
    setPreviewUrl(null)
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const scale = Math.min(1, 1024 / Math.max(width, height))
        const previewWidth = Math.max(1, Math.round(width * scale))
        const previewHeight = Math.max(1, Math.round(height * scale))
        const { url } = await resizeToBlob({ img: imgEl, width: previewWidth, height: previewHeight, mode, background, mimeType: format.mime, quality })
        if (cancelled) { URL.revokeObjectURL(url); return }
        if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current)
        previewObjectUrl.current = url
        setPreviewUrl(url)
      } catch {
        if (!cancelled) setPreviewUrl(null)
      }
    }, 200)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [imgEl, width, height, mode, background, format, quality, settingsValid])

  function clearResult() {
    generation.current++
    if (resizedObjectUrl.current) URL.revokeObjectURL(resizedObjectUrl.current)
    resizedObjectUrl.current = null
    result.current = null
    setResizedBlob(null)
    setResizedUrl(null)
    setProcessing(false)
  }

  async function handleFile(f, error) {
    if (error) {
      setUploadError(error)
      clearTimeout(errorTimer.current)
      errorTimer.current = setTimeout(() => setUploadError(null), 4000)
      return
    }
    setUploadError(null)
    const request = ++generation.current
    try {
      const { img, url } = await loadImage(f)
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(url); return }
      if (originalObjectUrl.current) URL.revokeObjectURL(originalObjectUrl.current)
      clearResult()
      originalObjectUrl.current = url
      resizedObjectUrl.current = null
      setUploadError(null)
      setFile(f)
      setImgEl(img)
      setOriginalUrl(url)
      setOriginalDims({ width: img.naturalWidth, height: img.naturalHeight })
      setWidth(img.naturalWidth)
      setHeight(img.naturalHeight)
      setActivePreset(null)
      setRenameValue(f.name.replace(/\.[^/.]+$/, '') + '-resized')
      showToast(`Loaded ${f.name}`, 'success')
    } catch (e) {
      if (mounted.current && request === generation.current) showToast(e.message, 'error')
    }
  }

  function showToast(message, kind = 'success') {
    clearTimeout(toastTimer.current)
    setToast({ message, kind })
    toastTimer.current = setTimeout(() => setToast(null), 3000)
  }

  function handleDimensionChange(axis, value) {
    clearResult()
    setActivePreset(null)
    const source = axis === 'width' ? originalDims.width : originalDims.height
    const next = toPixels(value, unit, Number(dpi), source)
    if (axis === 'width') {
      setWidth(next)
      if (lockRatio) setHeight(next ? Math.max(1, Math.round(next / ratio)) : 0)
    } else {
      setHeight(next)
      if (lockRatio) setWidth(next ? Math.max(1, Math.round(next * ratio)) : 0)
    }
  }

  function handlePresetSelect(preset) {
    clearResult()
    setActivePreset(preset)
    setUnit('px')
    setWidth(preset.width)
    setHeight(preset.height)
  }

  function resetSettings() {
    clearResult()
    setWidth(originalDims.width)
    setHeight(originalDims.height)
    setUnit('px')
    setDpi('300')
    setMode('fit')
    setBackground('#ffffff')
    setLockRatio(true)
    setFormat(FORMATS[0])
    setQuality(0.9)
    setActivePreset(null)
    setRenameValue(file?.name.replace(/\.[^/.]+$/, '') + '-resized')
  }

  async function handleResize() {
    if (!imgEl || !settingsValid) return
    const request = ++generation.current
    setProcessing(true)
    try {
      const { blob, url } = await resizeToBlob({
        img: imgEl,
        width,
        height,
        mimeType: format.mime,
        quality,
        mode,
        background,
      })
      if (!mounted.current || request !== generation.current) { URL.revokeObjectURL(url); return }
      if (resizedObjectUrl.current) URL.revokeObjectURL(resizedObjectUrl.current)
      resizedObjectUrl.current = url
      result.current = { blob, format, width, height }
      setResizedBlob(blob)
      setResizedUrl(url)
      showToast('Image resized', 'success')
    } catch (e) {
      if (mounted.current && request === generation.current) showToast(e.message, 'error')
    } finally {
      if (mounted.current && request === generation.current) setProcessing(false)
    }
  }

  function handleDownload() {
    if (!result.current) return
    downloadBlob(result.current.blob, `${renameValue || 'resized-image'}.${result.current.format.ext}`)
    showToast('Download started', 'success')
  }

  const spaceSaved = useMemo(() => {
    if (!file || !resizedBlob) return null
    const diff = file.size - resizedBlob.size
    const pct = file.size ? (diff / file.size) * 100 : 0
    return { diff, pct }
  }, [file, resizedBlob])

  return <>
    {!imgEl ? <UploadZone onFile={handleFile} error={uploadError} /> : (
          <div id="editor" className="grid scroll-mt-24 gap-6 md:grid-cols-5">
            <div className="md:col-span-3 space-y-6">
              <PreviewCompare
                originalUrl={originalUrl}
                resizedUrl={resizedUrl || previewUrl || originalUrl}
                originalDims={originalDims}
                resizedDims={settingsValid ? { width, height } : originalDims}
                originalSize={file.size}
                editedSize={resizedBlob?.size}
                busy={processing}
              />

              <div className="glass rounded-3xl p-5 md:p-6">
                <p className="text-xs font-mono uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3">
                  Presets
                </p>
                <PresetGrid activePreset={activePreset} onSelect={handlePresetSelect} />
              </div>

              <button
                onClick={() => {
                  if (originalObjectUrl.current) URL.revokeObjectURL(originalObjectUrl.current)
                  clearResult()
                  originalObjectUrl.current = null
                  clearWorkspaceImage()
                  setFile(null)
                  setImgEl(null)
                  setResizedUrl(null)
                  setResizedBlob(null)
                }}
                className="text-sm text-slate-600 dark:text-slate-300 hover:text-indigo-600 underline underline-offset-4"
              >
                Choose a different image
              </button>
            </div>

            <div data-editing-panel className="md:col-span-2 space-y-6">
              <ResizePanel
                width={displayedWidth}
                height={displayedHeight}
                unit={unit}
                dpi={dpi}
                lockRatio={lockRatio}
                mode={mode}
                background={background}
                format={format}
                quality={quality}
                onWidthChange={value => handleDimensionChange('width', value)}
                onHeightChange={value => handleDimensionChange('height', value)}
                onUnitChange={value => { clearResult(); setUnit(value) }}
                onDpiChange={value => {
                  clearResult()
                  if (['in', 'cm', 'mm'].includes(unit) && Number(value) >= 1 && Number(value) <= 1200) {
                    setWidth(toPixels(displayedWidth, unit, Number(value), originalDims.width))
                    setHeight(toPixels(displayedHeight, unit, Number(value), originalDims.height))
                  }
                  setDpi(value)
                }}
                onLockToggle={() => { clearResult(); setLockRatio(value => !value) }}
                onModeChange={value => { clearResult(); setMode(value) }}
                onBackgroundChange={value => { clearResult(); setBackground(value) }}
                onFormatChange={value => { clearResult(); setFormat(value) }}
                onQualityChange={value => { clearResult(); setQuality(value) }}
                onReset={resetSettings}
              />

              <div className="glass rounded-3xl p-6 md:p-7 space-y-4">
                <label className="block">
                  <span className="text-xs font-mono uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    File name
                  </span>
                  <div className="mt-1 flex items-center rounded-xl border border-indigo-100 dark:border-white/10 bg-white/80 dark:bg-white/5 overflow-hidden focus-within:border-indigo-400">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm bg-transparent"
                    />
                    <span className="pr-3 text-sm text-slate-600 dark:text-slate-300 font-mono">.{format.ext}</span>
                  </div>
                </label>

                <button
                  onClick={handleResize}
                  disabled={processing || !settingsValid}
                  className="w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-br from-indigo-500 to-cobalt-500 shadow-glass-lg hover:brightness-110 active:brightness-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {processing ? 'Resizing…' : `Resize to ${width}\u00d7${height}`}
                </button>

                {!settingsValid && <p role="alert" className="text-xs text-rose-600">Use 1–16,384 pixels per side, at most 40 megapixels, and a DPI from 1 to 1200.</p>}
                {settingsValid && <p className="text-xs text-slate-500 dark:text-slate-400">Output canvas: {width} × {height} px</p>}
                {resizedBlob && (
                  <>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl bg-white/60 dark:bg-white/5 px-3 py-2">
                        <p className="text-xs text-slate-600 dark:text-slate-300">Original</p>
                        <p className="font-mono font-medium">{formatBytes(file.size)}</p>
                      </div>
                      <div className="rounded-xl bg-white/60 dark:bg-white/5 px-3 py-2">
                        <p className="text-xs text-slate-600 dark:text-slate-300">New size</p>
                        <p className="font-mono font-medium text-indigo-500">{formatBytes(resizedBlob.size)}</p>
                      </div>
                    </div>
                    {spaceSaved && spaceSaved.diff > 0 && (
                      <p className="text-xs text-center text-emerald-600 dark:text-emerald-400 font-medium">
                        {spaceSaved.pct.toFixed(0)}% smaller &middot; saved {formatBytes(spaceSaved.diff)}
                      </p>
                    )}
                    <button
                      onClick={handleDownload}
                      className="w-full py-3 rounded-xl font-semibold border-2 border-indigo-500 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition"
                    >
                      Download image
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
    )}
    {toast && <div role={toast.kind === 'error' ? 'alert' : 'status'} className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl px-5 py-3 text-sm font-medium text-white md:bottom-6 ${toast.kind === 'error' ? 'bg-rose-600' : 'bg-indigo-600'}`}>{toast.message}</div>}
  </>
}
