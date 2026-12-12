import { useEffect, useRef, useState } from 'react'
import { Canvas, FabricImage, Rect } from 'fabric'

export default function ScreenshotCanvas({ image, onReady, onSelection, cropMode, onCropRegion, panMode, onPanMode }) {
  const element = useRef(null)
  const container = useRef(null)
  const instance = useRef(null)
  const [zoom, setZoom] = useState(100)
  const dragging = useRef(null)
  const cropStart = useRef(null)
  const cropRegion = useRef(null)
  const [region, setRegion] = useState(null)

  useEffect(() => {
    if (!image || !element.current) return
    const canvas = new Canvas(element.current, {
      width: image.naturalWidth,
      height: image.naturalHeight,
      selection: true,
      preserveObjectStacking: true,
    })
    instance.current = canvas
    const background = new FabricImage(image, { left: 0, top: 0, selectable: false, evented: false })
    canvas.add(background)
    canvas.sendObjectToBack(background)
    canvas.on('selection:created', event => onSelection(event.selected?.[0] || null))
    canvas.on('selection:updated', event => onSelection(event.selected?.[0] || null))
    canvas.on('selection:cleared', () => onSelection(null))
    canvas.on('object:moving', event => {
      const object = event.target
      if (!object || object === background) return
      const snap = 8
      if (Math.abs(object.left + object.getScaledWidth() / 2 - image.naturalWidth / 2) < snap) object.set('left', image.naturalWidth / 2 - object.getScaledWidth() / 2)
      if (Math.abs(object.top + object.getScaledHeight() / 2 - image.naturalHeight / 2) < snap) object.set('top', image.naturalHeight / 2 - object.getScaledHeight() / 2)
    })
    onReady(canvas)
    const keydown = event => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      const selected = canvas.getActiveObject()
      if (!selected) return
      if (event.key === 'Delete' || event.key === 'Backspace') { canvas.remove(selected); canvas.discardActiveObject(); canvas.requestRenderAll(); onSelection(null); return }
      const movement = event.shiftKey ? 10 : 1
      const delta = { ArrowLeft: [-movement, 0], ArrowRight: [movement, 0], ArrowUp: [0, -movement], ArrowDown: [0, movement] }[event.key]
      if (delta) { event.preventDefault(); selected.set({ left: selected.left + delta[0], top: selected.top + delta[1] }); selected.setCoords(); canvas.requestRenderAll() }
    }
    window.addEventListener('keydown', keydown)
    return () => { window.removeEventListener('keydown', keydown); onReady(null); instance.current = null; canvas.dispose() }
  }, [image, onReady, onSelection])

  function cropPoint(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    return { x: Math.max(0, Math.min(image.naturalWidth, (event.clientX - bounds.left) / bounds.width * image.naturalWidth)), y: Math.max(0, Math.min(image.naturalHeight, (event.clientY - bounds.top) / bounds.height * image.naturalHeight)) }
  }
  function cropDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId)
    cropStart.current = cropPoint(event)
    setRegion(null)
  }
  function cropMove(event) {
    if (!cropStart.current) return
    const point = cropPoint(event)
    const next = { x: Math.min(point.x, cropStart.current.x), y: Math.min(point.y, cropStart.current.y), width: Math.abs(point.x - cropStart.current.x), height: Math.abs(point.y - cropStart.current.y) }
    cropRegion.current = next
    setRegion(next)
  }
  function cropUp() {
    if (cropRegion.current?.width > 2 && cropRegion.current?.height > 2) onCropRegion(cropRegion.current)
    cropStart.current = null
  }

  useEffect(() => {
    const canvas = instance.current
    if (!canvas || !panMode) return
    const down = event => { dragging.current = { x: event.e.clientX, y: event.e.clientY }; canvas.selection = false }
    const move = event => {
      if (!dragging.current) return
      const dx = event.e.clientX - dragging.current.x
      const dy = event.e.clientY - dragging.current.y
      canvas.relativePan({ x: dx, y: dy })
      dragging.current = { x: event.e.clientX, y: event.e.clientY }
    }
    const up = () => { dragging.current = null; canvas.selection = true }
    canvas.on('mouse:down', down); canvas.on('mouse:move', move); canvas.on('mouse:up', up)
    return () => { up(); canvas.off('mouse:down', down); canvas.off('mouse:move', move); canvas.off('mouse:up', up) }
  }, [panMode, image])

  function addRectangle() {
    const canvas = instance.current
    if (!canvas) return
    const rect = new Rect({
      left: Math.round(canvas.width * .3), top: Math.round(canvas.height * .3),
      width: Math.max(40, canvas.width * .25), height: Math.max(40, canvas.height * .2),
      fill: 'rgba(79,70,229,.18)', stroke: '#4f46e5', strokeWidth: 3,
      cornerColor: '#4f46e5', cornerStyle: 'circle', transparentCorners: false,
    })
    canvas.add(rect); canvas.setActiveObject(rect); canvas.requestRenderAll(); onSelection(rect)
  }
  function changeZoom(value) {
    const canvas = instance.current
    if (!canvas) return
    const next = Math.min(400, Math.max(25, value))
    canvas.setZoom(next / 100); canvas.setDimensions({ width: image.naturalWidth * next / 100, height: image.naturalHeight * next / 100 })
    setZoom(next)
  }
  function fit() {
    const width = container.current?.clientWidth || image.naturalWidth
    changeZoom(Math.min(100, Math.floor(width / image.naturalWidth * 100)))
  }
  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await container.current?.requestFullscreen?.()
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">
      <button type="button" className="studio-input" onClick={addRectangle}>Add rectangle</button>
      <button type="button" className="studio-input" onClick={() => changeZoom(zoom - 25)} aria-label="Zoom out">−</button>
      <span className="self-center text-sm">{zoom}%</span>
      <button type="button" className="studio-input" onClick={() => changeZoom(zoom + 25)} aria-label="Zoom in">+</button>
      <button type="button" className="studio-input" onClick={fit}>Fit</button>
      <button type="button" className="studio-input" onClick={() => onPanMode(!panMode)} aria-pressed={panMode}>Pan</button>
      <button type="button" className="studio-input" onClick={fullscreen}>Fullscreen</button>
    </div>
    <div ref={container} className="max-h-[70vh] min-h-72 overflow-auto rounded-2xl bg-[radial-gradient(#94a3b8_1px,transparent_1px)] bg-[length:18px_18px] p-4 dark:bg-[radial-gradient(#475569_1px,transparent_1px)]">
      <div className="relative w-fit bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] shadow-xl">
        <canvas ref={element} aria-label="Interactive screenshot canvas" />
        {cropMode && <div className="absolute inset-0 z-10 cursor-crosshair touch-none" aria-label="Drag to select crop region" onPointerDown={cropDown} onPointerMove={cropMove} onPointerUp={cropUp} onPointerCancel={cropUp}>
          {region && <div className="pointer-events-none absolute border-2 border-indigo-500 bg-indigo-500/20" style={{ left: `${region.x / image.naturalWidth * 100}%`, top: `${region.y / image.naturalHeight * 100}%`, width: `${region.width / image.naturalWidth * 100}%`, height: `${region.height / image.naturalHeight * 100}%` }} />}
        </div>}
      </div>
    </div>
  </div>
}
