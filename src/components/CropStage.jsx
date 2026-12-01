import { useRef } from 'react'
import { clamp } from '../utils/cropImage'

const handles = ['nw', 'ne', 'sw', 'se']

export default function CropStage({ image, imageUrl, crop, onCropChange, ratio, zoom, onZoomChange, pan, onPanChange, circular }) {
  const stageRef = useRef(null)
  const gesture = useRef(null)
  const pointers = useRef(new Map())

  function point(event) {
    const bounds = stageRef.current.getBoundingClientRect()
    return { x: clamp((event.clientX - bounds.left) / bounds.width, 0, 1), y: clamp((event.clientY - bounds.top) / bounds.height, 0, 1) }
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    stageRef.current.setPointerCapture(event.pointerId)
    const position = point(event)
    pointers.current.set(event.pointerId, position)
    if (pointers.current.size === 2) {
      const [first, second] = [...pointers.current.values()]
      gesture.current = { action: 'pinch', distance: Math.hypot(first.x - second.x, first.y - second.y), zoom }
      return
    }
    gesture.current = { action: event.target.closest('[data-crop-action]')?.dataset.cropAction || 'pan', start: position, crop, pan }
  }

  function onPointerMove(event) {
    if (!pointers.current.has(event.pointerId)) return
    const position = point(event)
    pointers.current.set(event.pointerId, position)
    const current = gesture.current
    if (!current) return
    if (current.action === 'pinch' && pointers.current.size >= 2) {
      const [first, second] = [...pointers.current.values()]
      onZoomChange(clamp(current.zoom * Math.hypot(first.x - second.x, first.y - second.y) / Math.max(current.distance, 0.001), 1, 5))
      return
    }
    const deltaX = position.x - current.start.x
    const deltaY = position.y - current.start.y
    if (current.action === 'pan') {
      const edge = (zoom - 1) / 2
      onPanChange({ x: clamp(current.pan.x + deltaX, -edge, edge), y: clamp(current.pan.y + deltaY, -edge, edge) })
      return
    }
    if (current.action === 'move') {
      onCropChange({ ...current.crop, x: clamp(current.crop.x + deltaX, 0, 1 - current.crop.width), y: clamp(current.crop.y + deltaY, 0, 1 - current.crop.height) })
      return
    }
    const west = current.action.includes('w')
    const north = current.action.includes('n')
    const anchorX = west ? current.crop.x + current.crop.width : current.crop.x
    const anchorY = north ? current.crop.y + current.crop.height : current.crop.y
    const candidateWidth = Math.abs(position.x - anchorX)
    const candidateHeight = Math.abs(position.y - anchorY)
    if (ratio) {
      const normalizedHeight = image.naturalWidth / image.naturalHeight / ratio
      const widthFromHeight = candidateHeight / normalizedHeight
      const horizontalChange = Math.abs(candidateWidth - current.crop.width)
      const verticalChange = Math.abs(widthFromHeight - current.crop.width)
      const maximumWidth = Math.min(west ? anchorX : 1 - anchorX, (north ? anchorY : 1 - anchorY) / normalizedHeight)
      const width = clamp(horizontalChange >= verticalChange ? candidateWidth : widthFromHeight, 0.05, maximumWidth)
      const height = width * normalizedHeight
      onCropChange({ x: west ? anchorX - width : anchorX, y: north ? anchorY - height : anchorY, width, height })
      return
    }
    const width = clamp(candidateWidth, 0.05, west ? anchorX : 1 - anchorX)
    const height = clamp(candidateHeight, 0.05, north ? anchorY : 1 - anchorY)
    onCropChange({ x: west ? anchorX - width : anchorX, y: north ? anchorY - height : anchorY, width, height })
  }

  function onPointerUp(event) {
    pointers.current.delete(event.pointerId)
    if (stageRef.current.hasPointerCapture(event.pointerId)) stageRef.current.releasePointerCapture(event.pointerId)
    gesture.current = null
  }

  function onKeyDown(event) {
    const step = event.shiftKey ? 0.02 : 0.005
    const movement = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
    if (!movement) return
    event.preventDefault()
    onCropChange({ ...crop, x: clamp(crop.x + movement[0], 0, 1 - crop.width), y: clamp(crop.y + movement[1], 0, 1 - crop.height) })
  }

  return <div className="studio-card p-3 sm:p-5">
    <div ref={stageRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-xl bg-slate-900 touch-none select-none" style={{ aspectRatio: `${image.naturalWidth} / ${image.naturalHeight}` }}>
      <img src={imageUrl} alt="Crop source" draggable={false} className="absolute inset-0 h-full w-full pointer-events-none" style={{ transform: `translate(${pan.x * 100}%, ${pan.y * 100}%) scale(${zoom})` }} />
      <div className="pointer-events-none absolute inset-0 bg-black/50" />
      <div className="pointer-events-none absolute inset-0" style={{ clipPath: `inset(${crop.y * 100}% ${(1 - crop.x - crop.width) * 100}% ${(1 - crop.y - crop.height) * 100}% ${crop.x * 100}%${circular ? ' round 50%' : ''})` }}><img src={imageUrl} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={{ transform: `translate(${pan.x * 100}%, ${pan.y * 100}%) scale(${zoom})` }} /></div>
      <div data-crop-action="move" role="group" aria-label="Crop selection. Drag to move or use the arrow keys." tabIndex={0} onKeyDown={onKeyDown} className={`absolute cursor-move touch-none border-2 border-white shadow-lg focus-visible:outline focus-visible:outline-4 focus-visible:outline-indigo-500 ${circular ? 'rounded-full' : ''}`} style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }}>
        {!circular && <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">{Array.from({ length: 9 }, (_, index) => <span key={index} className="border border-white/30" />)}</div>}
        {handles.map(handle => <span key={handle} data-crop-action={handle} aria-hidden="true" className={`absolute z-10 h-7 w-7 rounded-full border-2 border-indigo-600 bg-white shadow sm:h-4 sm:w-4 ${handle === 'nw' || handle === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize'} ${handle.includes('n') ? 'top-0' : 'bottom-0'} ${handle.includes('w') ? 'left-0' : 'right-0'}`} />)}
      </div>
    </div>
    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Drag inside the selection to move it. Drag a corner to resize. Drag outside to position the image. Pinch to zoom on touch devices.</p>
  </div>
}
