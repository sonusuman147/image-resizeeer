import { useCallback, useEffect, useRef, useState } from 'react'
import { loadImage } from '../utils/resizeImage'
import { clearWorkspaceImage, setWorkspaceImage, useWorkspaceImage } from '../utils/uploadWorkspace'

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/svg+xml']

export default function UploadZone({ onFile, error, acceptedTypes = ACCEPTED, supportedLabel = 'PNG, JPG, WEBP, GIF, BMP, SVG', allowUnrecognizedMime = false }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)
  const [inspectionError, setInspectionError] = useState('')
  const request = useRef(0)
  const workspaceFile = useWorkspaceImage()
  useEffect(() => () => { request.current++ }, [])
  const compatible = workspaceFile && (acceptedTypes.includes(workspaceFile.file.type) || allowUnrecognizedMime && !workspaceFile.file.type)

  const handleFiles = useCallback(
    (files) => {
      const file = files?.[0]
      if (!file) return
      if (!acceptedTypes.includes(file.type) && !(allowUnrecognizedMime && (file.type === 'application/octet-stream' || file.type === ''))) {
        setInspectionError(`That file type isn’t supported here. Try ${supportedLabel}.`)
        onFile(null, `That file type isn’t supported here. Try ${supportedLabel}.`)
        return
      }
      if (file.size > 25 * 1024 * 1024) {
        setInspectionError('That file is over 25MB. Try a smaller image.')
        onFile(null, 'That file is over 25MB. Try a smaller image.')
        return
      }
      const id = ++request.current
      setInspectionError('')
      if (allowUnrecognizedMime) { onFile(file, null); return }
      loadImage(file).then(({ img, url }) => {
        if (id !== request.current) { URL.revokeObjectURL(url); return }
        setWorkspaceImage(file, img.naturalWidth, img.naturalHeight, url)
        onFile(file, null)
      }).catch(cause => { if (id === request.current) { setInspectionError(cause.message); onFile(null, cause.message) } })
    },
    [onFile, acceptedTypes, supportedLabel, allowUnrecognizedMime]
  )

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    handleFiles(e.dataTransfer.files)
  }

  const onPaste = (e) => {
    const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'))
    if (item) handleFiles([item.getAsFile()])
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onPaste={onPaste}
      tabIndex={0}
      role="button"
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
      className={`grid-backdrop relative cursor-pointer rounded-3xl border-2 border-dashed transition-all duration-200 ${
        dragging
          ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-500/10 scale-[1.01]'
          : 'border-indigo-200 dark:border-indigo-400/20 hover:border-indigo-400'
      } glass px-8 py-16 md:py-20 flex flex-col items-center justify-center text-center`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={acceptedTypes.join(',')}
        className="hidden"
        tabIndex={-1}
        onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }}
      />
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-cobalt-500 flex items-center justify-center mb-5 shadow-glass-lg">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m0-12l-4 4m4-4l4 4" />
          <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
        </svg>
      </div>
      <p className="font-display font-semibold text-xl md:text-2xl">
        Drop an image, or <span className="text-indigo-500">click to browse</span>
      </p>
      <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
        You can also paste an image from your clipboard &middot; {supportedLabel} &middot; up to 25MB
      </p>
      {compatible && <div className="mt-5 rounded-xl border border-indigo-200 bg-white/90 p-4 text-left dark:border-indigo-400/30 dark:bg-slate-900/90" onClick={event => event.stopPropagation()}><p className="text-sm font-semibold">Continue with {workspaceFile.file.name}</p><p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Your last image is available in compatible tools.</p><div className="mt-3 flex gap-3"><button type="button" className="studio-button" onClick={() => handleFiles([workspaceFile.file])}>Use image</button><button type="button" className="text-sm text-indigo-600 dark:text-indigo-300" onClick={clearWorkspaceImage}>Clear</button></div></div>}
      {(error || inspectionError) && (
        <p role="alert" className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 rounded-full px-4 py-1.5">
          {error || inspectionError}
        </p>
      )}
    </div>
  )
}
