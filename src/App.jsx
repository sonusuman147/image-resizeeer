import { useEffect, useMemo, useState } from 'react'
import Header from './components/Header'
import UploadZone from './components/UploadZone'
import PresetGrid from './components/PresetGrid'
import ResizePanel, { FORMATS } from './components/ResizePanel'
import PreviewCompare from './components/PreviewCompare'
import { loadImage, resizeToBlob, formatBytes, downloadBlob } from './utils/resizeImage'

export default function App() {
  const [dark, setDark] = useState(false)
  const [file, setFile] = useState(null)
  const [uploadError, setUploadError] = useState(null)
  const [imgEl, setImgEl] = useState(null)
  const [originalUrl, setOriginalUrl] = useState(null)
  const [originalDims, setOriginalDims] = useState({ width: 0, height: 0 })

  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [lockRatio, setLockRatio] = useState(true)
  const [format, setFormat] = useState(FORMATS[0])
  const [quality, setQuality] = useState(0.9)
  const [activePreset, setActivePreset] = useState(null)

  const [resizedUrl, setResizedUrl] = useState(null)
  const [resizedBlob, setResizedBlob] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [toast, setToast] = useState(null)
  const [renameValue, setRenameValue] = useState('resized-image')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const ratio = originalDims.width && originalDims.height ? originalDims.width / originalDims.height : 1

  async function handleFile(f, error) {
    if (error) {
      setUploadError(error)
      setTimeout(() => setUploadError(null), 4000)
      return
    }
    try {
      const { img, url } = await loadImage(f)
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
      showToast(e.message, 'error')
    }
  }

  function showToast(message, kind = 'success') {
    setToast({ message, kind })
    setTimeout(() => setToast(null), 3000)
  }

  function handleWidthChange(w) {
    setActivePreset(null)
    setWidth(w)
    if (lockRatio && ratio) setHeight(Math.round(w / ratio))
  }

  function handleHeightChange(h) {
    setActivePreset(null)
    setHeight(h)
    if (lockRatio && ratio) setWidth(Math.round(h * ratio))
  }

  function handlePresetSelect(preset) {
    setActivePreset(preset)
    setWidth(preset.width)
    setHeight(preset.height)
  }

  async function handleResize() {
    if (!imgEl) return
    setProcessing(true)
    try {
      const { blob, url } = await resizeToBlob({
        img: imgEl,
        width,
        height,
        mimeType: format.mime,
        quality,
      })
      setResizedBlob(blob)
      setResizedUrl(url)
      showToast('Image resized', 'success')
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setProcessing(false)
    }
  }

  function handleDownload() {
    if (!resizedBlob) return
    downloadBlob(resizedBlob, `${renameValue || 'resized-image'}.${format.ext}`)
    showToast('Download started', 'success')
  }

  const spaceSaved = useMemo(() => {
    if (!file || !resizedBlob) return null
    const diff = file.size - resizedBlob.size
    const pct = file.size ? (diff / file.size) * 100 : 0
    return { diff, pct }
  }, [file, resizedBlob])

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-indigo-50 via-white to-cobalt-50 dark:from-[#0E0C1E] dark:via-[#0E0C1E] dark:to-[#161233] -z-10" />
      <div className="pointer-events-none fixed -top-40 -right-40 w-96 h-96 rounded-full bg-indigo-300/30 blur-3xl -z-10" />
      <div className="pointer-events-none fixed -bottom-40 -left-40 w-96 h-96 rounded-full bg-cobalt-300/30 blur-3xl -z-10" />

      <Header dark={dark} onToggleDark={() => setDark((d) => !d)} />

      <main className="max-w-5xl mx-auto px-6 md:px-10 pb-24">
        {/* Hero */}
        <section className="pt-8 pb-12 text-center">
          <div className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-mono uppercase tracking-wider text-indigo-500 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Runs entirely in your browser &middot; nothing is uploaded
          </div>
          <h1 className="font-display font-semibold text-4xl md:text-6xl tracking-tight leading-[1.05]">
            Resize any image to
            <br />
            <span className="bg-gradient-to-r from-indigo-500 to-cobalt-500 bg-clip-text text-transparent">
              the exact pixel.
            </span>
          </h1>
          <p className="mt-5 text-ink/60 dark:text-white/50 max-w-lg mx-auto">
            Drop a photo, pick a platform preset or type your own dimensions, and export instantly.
            Your files never leave this tab.
          </p>
        </section>

        {/* Upload or workspace */}
        {!imgEl ? (
          <UploadZone onFile={handleFile} error={uploadError} />
        ) : (
          <div className="grid md:grid-cols-5 gap-6">
            <div className="md:col-span-3 space-y-6">
              <PreviewCompare
                originalUrl={originalUrl}
                resizedUrl={resizedUrl || originalUrl}
                originalDims={originalDims}
                resizedDims={resizedUrl ? { width, height } : originalDims}
              />

              <div className="glass rounded-3xl p-5 md:p-6">
                <p className="text-xs font-mono uppercase tracking-wider text-ink/40 dark:text-white/30 mb-3">
                  Presets
                </p>
                <PresetGrid activePreset={activePreset} onSelect={handlePresetSelect} />
              </div>

              <button
                onClick={() => {
                  setFile(null)
                  setImgEl(null)
                  setResizedUrl(null)
                  setResizedBlob(null)
                }}
                className="text-sm text-ink/50 dark:text-white/40 hover:text-indigo-500 underline underline-offset-4"
              >
                Choose a different image
              </button>
            </div>

            <div className="md:col-span-2 space-y-6">
              <ResizePanel
                width={width}
                height={height}
                lockRatio={lockRatio}
                format={format}
                quality={quality}
                onWidthChange={handleWidthChange}
                onHeightChange={handleHeightChange}
                onLockToggle={() => setLockRatio((l) => !l)}
                onFormatChange={setFormat}
                onQualityChange={setQuality}
              />

              <div className="glass rounded-3xl p-6 md:p-7 space-y-4">
                <label className="block">
                  <span className="text-xs font-mono uppercase tracking-wider text-ink/40 dark:text-white/30">
                    File name
                  </span>
                  <div className="mt-1 flex items-center rounded-xl border border-indigo-100 dark:border-white/10 bg-white/80 dark:bg-white/5 overflow-hidden focus-within:border-indigo-400">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm bg-transparent outline-none"
                    />
                    <span className="pr-3 text-sm text-ink/40 dark:text-white/30 font-mono">.{format.ext}</span>
                  </div>
                </label>

                <button
                  onClick={handleResize}
                  disabled={processing || width < 1 || height < 1}
                  className="w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-br from-indigo-500 to-cobalt-500 shadow-glass-lg hover:brightness-110 active:brightness-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {processing ? 'Resizing…' : `Resize to ${width}\u00d7${height}`}
                </button>

                {resizedBlob && (
                  <>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl bg-white/60 dark:bg-white/5 px-3 py-2">
                        <p className="text-xs text-ink/40 dark:text-white/30">Original</p>
                        <p className="font-mono font-medium">{formatBytes(file.size)}</p>
                      </div>
                      <div className="rounded-xl bg-white/60 dark:bg-white/5 px-3 py-2">
                        <p className="text-xs text-ink/40 dark:text-white/30">New size</p>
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
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 rounded-2xl shadow-glass-lg font-medium text-sm text-white ${
            toast.kind === 'error' ? 'bg-rose-500' : 'bg-gradient-to-br from-indigo-500 to-cobalt-500'
          }`}
        >
          {toast.message}
        </div>
      )}

      <footer className="text-center text-xs text-ink/40 dark:text-white/30 pb-8">
        Built with PixelFit &middot; images are processed locally and never uploaded
      </footer>
    </div>
  )
}
