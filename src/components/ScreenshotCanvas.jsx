import { useEffect, useRef, useState } from 'react'
import { Canvas, FabricImage, Rect, PencilBrush, Line, Triangle, Circle, Group, Text } from 'fabric'

export default function ScreenshotCanvas({ image, onReady, onSelection, onLayersChange, cropMode, onCropRegion, panMode, onPanMode, annotation }) {
  const element = useRef(null)
  const container = useRef(null)
  const instance = useRef(null)
  const [zoom, setZoom] = useState(100)
  const dragging = useRef(null)
  const cropStart = useRef(null)
  const cropRegion = useRef(null)
  const [region, setRegion] = useState(null)
  const stepNumber = useRef(1)

  useEffect(() => {
    if (!image || !element.current) return
    const canvas = new Canvas(element.current, {
      width: image.naturalWidth,
      height: image.naturalHeight,
      selection: true,
      preserveObjectStacking: true,
    })
    instance.current = canvas
    const background = new FabricImage(image, { left: 0, top: 0, selectable: false, evented: false, layerRole: 'background', layerName: 'Original screenshot' })
    canvas.add(background)
    canvas.sendObjectToBack(background)
    canvas.on('object:added', () => onLayersChange(canvas))
    canvas.on('object:removed', () => onLayersChange(canvas))
    canvas.on('selection:created', () => onSelection(canvas.getActiveObject()))
    canvas.on('selection:updated', () => onSelection(canvas.getActiveObject()))
    canvas.on('selection:cleared', () => onSelection(null))
    canvas.on('text:changed', event => onSelection(event.target))
    canvas.on('object:modified', event => onSelection(event.target))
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
      if (event.key === 'Delete' || event.key === 'Backspace') { if (selected.layerRole) return; canvas.remove(...canvas.getActiveObjects().filter(object => !object.layerRole)); canvas.discardActiveObject(); canvas.requestRenderAll(); onSelection(null); return }
      const movement = event.shiftKey ? 10 : 1
      const delta = { ArrowLeft: [-movement, 0], ArrowRight: [movement, 0], ArrowUp: [0, -movement], ArrowDown: [0, movement] }[event.key]
      if (delta) { event.preventDefault(); selected.set({ left: selected.left + delta[0], top: selected.top + delta[1] }); selected.setCoords(); canvas.requestRenderAll() }
    }
    window.addEventListener('keydown', keydown)
    return () => { window.removeEventListener('keydown', keydown); onReady(null); instance.current = null; canvas.dispose() }
  }, [image, onReady, onSelection, onLayersChange])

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

  useEffect(() => {
    const canvas = instance.current
    if (!canvas) return
    canvas.isDrawingMode = ['Pen', 'Pencil', 'Highlighter', 'Marker'].includes(annotation.tool)
    if (canvas.isDrawingMode) {
      const brush = new PencilBrush(canvas)
      const opacity = annotation.opacity / 100 * (annotation.tool === 'Highlighter' ? .4 : annotation.tool === 'Marker' ? .73 : 1)
      brush.color = annotation.color + Math.round(opacity * 255).toString(16).padStart(2, '0')
      brush.width = annotation.tool === 'Pencil' ? Math.max(1, annotation.width / 2) : annotation.tool === 'Highlighter' ? annotation.width * 4 : annotation.width
      canvas.freeDrawingBrush = brush
    }
    if (!['Line', 'Arrow', 'Double arrow', 'Dashed line', 'Dotted line'].includes(annotation.tool)) return
    let start = null
    const down = event => { start = canvas.getScenePoint(event.e) }
    const up = event => {
      if (!start) return
      const end = canvas.getScenePoint(event.e)
      const dx = end.x - start.x, dy = end.y - start.y
      if (Math.hypot(dx, dy) < 3) { start = null; return }
      const line = new Line([start.x, start.y, end.x, end.y], {
        stroke: annotation.color, strokeWidth: annotation.width, opacity: annotation.opacity / 100,
        strokeDashArray: annotation.tool === 'Dashed line' ? [annotation.width * 4, annotation.width * 2] : annotation.tool === 'Dotted line' ? [annotation.width, annotation.width * 2] : null,
      })
      const objects = [line]
      for (const atStart of annotation.tool === 'Double arrow' ? [false, true] : annotation.tool === 'Arrow' ? [false] : []) {
        objects.push(new Triangle({
          left: atStart ? start.x : end.x, top: atStart ? start.y : end.y, originX: 'center', originY: 'center',
          width: annotation.width * 5, height: annotation.width * 6, fill: annotation.color,
          angle: Math.atan2(dy, dx) * 180 / Math.PI + (atStart ? -90 : 90), opacity: annotation.opacity / 100,
        }))
      }
      const object = objects.length > 1 ? new Group(objects) : line
      canvas.add(object); canvas.setActiveObject(object); canvas.requestRenderAll(); onSelection(object)
      start = null
    }
    canvas.on('mouse:down', down); canvas.on('mouse:up', up)
    return () => { canvas.off('mouse:down', down); canvas.off('mouse:up', up); canvas.isDrawingMode = false }
  }, [annotation, image, onSelection])

  function addStepMarker() {
    const canvas = instance.current
    if (!canvas) return
    const centerX = canvas.width * .5, centerY = canvas.height * .5
    const circle = new Circle({ radius: 18, fill: annotation.color, originX: 'center', originY: 'center', left: centerX, top: centerY })
    const label = new Text(String(stepNumber.current++), { fontSize: 20, fill: '#ffffff', fontWeight: 'bold', originX: 'center', originY: 'center', left: centerX, top: centerY })
    const object = new Group([circle, label])
    canvas.add(object); canvas.setActiveObject(object); canvas.requestRenderAll(); onSelection(object)
  }
  function eraseSelected() {
    const canvas = instance.current
    const objects = canvas?.getActiveObjects().filter(object => !object.layerRole)
    if (!objects?.length) return
    canvas.remove(...objects); canvas.discardActiveObject(); canvas.requestRenderAll(); onSelection(null)
  }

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
      <button type="button" className="studio-input" onClick={addStepMarker}>Add step marker</button>
      <button type="button" className="studio-input" onClick={eraseSelected}>Erase selected</button>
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
