import { useEffect, useRef, useState } from 'react'
import { Canvas, FabricImage, Rect, PencilBrush, Line, Triangle, Circle, Group, Text, ActiveSelection } from 'fabric'

export default function ScreenshotCanvas({ image, onReady, onSelection, onLayersChange, onCanvasChange, cropMode, onCropRegion, panMode, onPanMode, annotation, redactionEnabled, redactionShape, redactionZones = [], onRedactionRegion, ocrLines = [], selectedOcrId, onSelectOcr, sampleColorEnabled, onSampleColor, maskPainting, maskBrushSize, onMaskStroke }) {
  const element = useRef(null)
  const container = useRef(null)
  const instance = useRef(null)
  const [zoom, setZoom] = useState(100)
  const dragging = useRef(null)
  const cropStart = useRef(null)
  const cropRegion = useRef(null)
  const [region, setRegion] = useState(null)
  const redactionStart = useRef(null)
  const redactionPath = useRef([])
  const [redactionPoints, setRedactionPoints] = useState([])
  const maskPath = useRef([])
  const [maskPoints, setMaskPoints] = useState([])
  const stepNumber = useRef(1)
  const [menu, setMenu] = useState(null)
  const editorFocused = useRef(false)
  const touchPoints = useRef(new Map())
  const pinch = useRef(null)
  const zoomTouched = useRef(false)

  useEffect(() => {
    if (!image || !element.current) return
    const canvas = new Canvas(element.current, {
      width: image.naturalWidth,
      height: image.naturalHeight,
      selection: true,
      preserveObjectStacking: true,
      enableRetinaScaling: window.innerWidth > 768,
    })
    canvas.upperCanvasEl.tabIndex = 0
    canvas.upperCanvasEl.setAttribute('aria-label', 'Editable screenshot surface')
    instance.current = canvas
    const background = new FabricImage(image, { left: 0, top: 0, selectable: false, evented: false, layerRole: 'background', layerName: 'Original screenshot' })
    canvas.add(background)
    canvas.sendObjectToBack(background)
    canvas.on('object:added', () => onLayersChange(canvas))
    canvas.on('object:removed', () => onLayersChange(canvas))
    canvas.on('selection:created', () => onSelection(canvas.getActiveObject()))
    canvas.on('selection:updated', () => onSelection(canvas.getActiveObject()))
    canvas.on('selection:cleared', () => onSelection(null))
    canvas.on('text:changed', event => { onSelection(event.target); onCanvasChange() })
    canvas.on('object:modified', event => { onSelection(event.target); onCanvasChange() })
    canvas.on('object:moving', event => {
      const object = event.target
      if (!object || object === background) return
      const snap = 8
      if (Math.abs(object.left + object.getScaledWidth() / 2 - image.naturalWidth / 2) < snap) object.set('left', image.naturalWidth / 2 - object.getScaledWidth() / 2)
      if (Math.abs(object.top + object.getScaledHeight() / 2 - image.naturalHeight / 2) < snap) object.set('top', image.naturalHeight / 2 - object.getScaledHeight() / 2)
    })
    const initial = Math.min(1, Math.max(.05, ((container.current?.clientWidth || image.naturalWidth) - 32) / image.naturalWidth))
    if (initial < 1) { canvas.setZoom(initial); canvas.setDimensions({ width: image.naturalWidth * initial, height: image.naturalHeight * initial }); setZoom(Math.round(initial * 100)) }
    const resize = () => {
      if (zoomTouched.current || !container.current || instance.current !== canvas) return
      const next = Math.min(1, Math.max(.05, (container.current.clientWidth - 32) / image.naturalWidth))
      canvas.setZoom(next); canvas.setDimensions({ width: image.naturalWidth * next, height: image.naturalHeight * next }); setZoom(Math.round(next * 100))
    }
    const observer = new ResizeObserver(resize); observer.observe(container.current)
    onReady(canvas)
    const keydown = event => {
      if (!editorFocused.current || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || event.target?.isContentEditable) return
      if (event.key === 'Escape') { canvas.discardActiveObject(); canvas.requestRenderAll(); setMenu(null); event.preventDefault(); return }
      if (event.code === 'Space' && !event.repeat) { event.preventDefault(); onPanMode(true); return }
      const selected = canvas.getActiveObject()
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') { event.preventDefault(); const objects = canvas.getObjects().filter(object => !object.layerRole && object.visible && object.selectable); if (objects.length) { canvas.setActiveObject(new ActiveSelection(objects, { canvas })); canvas.requestRenderAll() } return }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd' && selected) { event.preventDefault(); void duplicateSelected(); return }
      if (!selected || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Delete' || event.key === 'Backspace') { if (selected.layerRole) return; event.preventDefault(); eraseSelected(); return }
      const movement = event.shiftKey ? 10 : 1
      const delta = { ArrowLeft: [-movement, 0], ArrowRight: [movement, 0], ArrowUp: [0, -movement], ArrowDown: [0, movement] }[event.key]
      if (delta) { event.preventDefault(); selected.set({ left: selected.left + delta[0], top: selected.top + delta[1] }); selected.setCoords(); canvas.requestRenderAll(); onCanvasChange() }
    }
    const keyup = event => { if (event.code === 'Space' && editorFocused.current) onPanMode(false) }
    const blur = () => onPanMode(false)
    const outside = event => { if (!container.current?.contains(event.target)) { editorFocused.current = false; setMenu(null) } }
    const focus = () => { editorFocused.current = true }
    canvas.upperCanvasEl.addEventListener('focus', focus)
    const nativeMenu = event => { event.preventDefault(); event.stopPropagation(); editorFocused.current = true; const bounds = container.current?.getBoundingClientRect(); if (bounds) setMenu({ x: Math.max(4, Math.min(bounds.width - 180, event.clientX - bounds.left)), y: Math.max(4, Math.min(bounds.height - 180, event.clientY - bounds.top)) }) }
    canvas.upperCanvasEl.addEventListener('contextmenu', nativeMenu)
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup); window.addEventListener('blur', blur); window.addEventListener('pointerdown', outside)
    return () => { observer.disconnect(); canvas.upperCanvasEl.removeEventListener('focus', focus); canvas.upperCanvasEl.removeEventListener('contextmenu', nativeMenu); window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', blur); window.removeEventListener('pointerdown', outside); onReady(null); instance.current = null; canvas.dispose() }
  }, [image, onReady, onSelection, onLayersChange, onCanvasChange, onPanMode])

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
  function redactionDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = cropPoint(event)
    redactionStart.current = point
    redactionPath.current = [point]
    setRedactionPoints([point])
  }
  function redactionMove(event) {
    if (!redactionStart.current) return
    const point = cropPoint(event)
    redactionPath.current = redactionShape === 'Rectangle' ? [redactionStart.current, point] : redactionPath.current.length < 1000 ? [...redactionPath.current, point] : redactionPath.current
    setRedactionPoints(redactionPath.current)
  }
  function redactionUp(event) {
    if (!redactionStart.current) return
    const point = cropPoint(event)
    const points = redactionShape === 'Rectangle' ? [redactionStart.current, point] : [...redactionPath.current, point]
    const xs = points.map(item => item.x), ys = points.map(item => item.y)
    if (Math.max(...xs) - Math.min(...xs) > 2 && Math.max(...ys) - Math.min(...ys) > 2) onRedactionRegion({ shape: redactionShape, points })
    redactionStart.current = null
    redactionPath.current = []
    setRedactionPoints([])
  }
  const redactionSvg = zone => zone.shape === 'Rectangle'
    ? <rect x={Math.min(zone.points[0].x, zone.points[1].x)} y={Math.min(zone.points[0].y, zone.points[1].y)} width={Math.abs(zone.points[1].x - zone.points[0].x)} height={Math.abs(zone.points[1].y - zone.points[0].y)} />
    : <polygon points={zone.points.map(point => `${point.x},${point.y}`).join(' ')} />
  function maskDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId)
    maskPath.current = [cropPoint(event)]
    setMaskPoints(maskPath.current)
  }
  function maskMove(event) {
    if (!maskPath.current.length) return
    maskPath.current = maskPath.current.length < 1000 ? [...maskPath.current, cropPoint(event)] : maskPath.current
    setMaskPoints(maskPath.current)
  }
  function maskUp(event) {
    if (!maskPath.current.length) return
    onMaskStroke([...maskPath.current, cropPoint(event)])
    maskPath.current = []
    setMaskPoints([])
  }

  useEffect(() => {
    const canvas = instance.current
    if (!canvas || !panMode) return
    const clientPoint = event => { const pointer = event.e.touches?.[0] || event.e.changedTouches?.[0] || event.e; return { x: pointer.clientX, y: pointer.clientY } }
    const down = event => { dragging.current = clientPoint(event); canvas.selection = false }
    const move = event => {
      if (!dragging.current) return
      const point = clientPoint(event)
      const dx = point.x - dragging.current.x
      const dy = point.y - dragging.current.y
      canvas.relativePan({ x: dx, y: dy })
      dragging.current = point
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
    const centerX = image.naturalWidth * .5, centerY = image.naturalHeight * .5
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
  async function duplicateSelected() {
    const canvas = instance.current
    const objects = canvas?.getActiveObjects().filter(object => !object.layerRole)
    if (!objects?.length) return
    const copies = await Promise.all(objects.map(object => object.clone(['visualKind', 'layerName'])))
    if (instance.current !== canvas) return
    copies.forEach((copy, index) => { copy.set({ left: objects[index].left + 20, top: objects[index].top + 20, layerName: `${objects[index].layerName || 'Object'} copy` }); canvas.add(copy) })
    canvas.setActiveObject(copies.length === 1 ? copies[0] : new ActiveSelection(copies, { canvas }))
    canvas.requestRenderAll(); onSelection(canvas.getActiveObject()); onCanvasChange(); setMenu(null)
  }

  function addRectangle() {
    const canvas = instance.current
    if (!canvas) return
    const rect = new Rect({
      left: Math.round(image.naturalWidth * .3), top: Math.round(image.naturalHeight * .3),
      width: Math.max(40, image.naturalWidth * .25), height: Math.max(40, image.naturalHeight * .2),
      fill: 'rgba(79,70,229,.18)', stroke: '#4f46e5', strokeWidth: 3,
      cornerColor: '#4f46e5', cornerStyle: 'circle', transparentCorners: false,
    })
    canvas.add(rect); canvas.setActiveObject(rect); canvas.requestRenderAll(); onSelection(rect)
  }
  function changeZoom(value) {
    const canvas = instance.current
    if (!canvas) return
    const next = Math.min(400, Math.max(5, value))
    zoomTouched.current = true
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
  function pointerDown(event) {
    editorFocused.current = true
    if (event.pointerType !== 'touch') return
    touchPoints.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (touchPoints.current.size === 2) { const [a, b] = [...touchPoints.current.values()]; pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom } }
  }
  function pointerMove(event) {
    if (!touchPoints.current.has(event.pointerId)) return
    touchPoints.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pinch.current && touchPoints.current.size === 2) { const [a, b] = [...touchPoints.current.values()]; changeZoom(pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.current.distance)) }
  }
  function pointerUp(event) { touchPoints.current.delete(event.pointerId); if (touchPoints.current.size < 2) pinch.current = null }
  function contextMenu(event) {
    event.preventDefault(); editorFocused.current = true
    const bounds = container.current?.getBoundingClientRect()
    if (bounds) setMenu({ x: Math.max(4, Math.min(bounds.width - 180, event.clientX - bounds.left)), y: Math.max(4, Math.min(bounds.height - 180, event.clientY - bounds.top)) })
  }
  return <div className="min-w-0 space-y-3">
    <div className="flex flex-wrap gap-2">
      <button type="button" className="studio-input min-h-11" title="Add an editable rectangle" onClick={addRectangle}>Add rectangle</button>
      <button type="button" className="studio-input min-h-11" title="Add a numbered marker" onClick={addStepMarker}>Add step marker</button>
      <button type="button" className="studio-input min-h-11" title="Remove selected objects (Delete)" onClick={eraseSelected}>Erase selected</button>
      <button type="button" className="studio-input min-h-11" title="Duplicate selected objects (Ctrl+D)" onClick={duplicateSelected}>Duplicate</button>
      <button type="button" className="studio-input min-h-11" title="Open object actions" onClick={() => setMenu(menu ? null : { x: 8, y: 8 })}>Actions</button>
      <button type="button" className="studio-input min-h-11" title="Zoom out" onClick={() => changeZoom(zoom - 25)} aria-label="Zoom out">−</button>
      <span className="self-center text-sm">{zoom}%</span>
      <button type="button" className="studio-input min-h-11" title="Zoom in" onClick={() => changeZoom(zoom + 25)} aria-label="Zoom in">+</button>
      <button type="button" className="studio-input min-h-11" title="Fit canvas to view" onClick={fit}>Fit</button>
      <button type="button" className="studio-input min-h-11" title="Drag to pan (hold Space)" onClick={() => onPanMode(!panMode)} aria-pressed={panMode}>Pan</button>
      <button type="button" className="studio-input min-h-11" title="Fullscreen canvas preview" onClick={fullscreen}>Fullscreen</button>
    </div>
    <div ref={container} aria-label="Canvas viewport" className="relative max-h-[70vh] min-h-72 max-w-full overflow-auto rounded-2xl bg-[radial-gradient(#94a3b8_1px,transparent_1px)] bg-[length:18px_18px] p-2 sm:p-4 dark:bg-[radial-gradient(#475569_1px,transparent_1px)]" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onContextMenu={contextMenu}>
      <div className="relative w-fit bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] shadow-xl" style={{ touchAction: 'none' }}>
        <canvas ref={element} aria-label="Interactive screenshot canvas" />
        {cropMode && <div className="absolute inset-0 z-10 cursor-crosshair touch-none" aria-label="Drag to select crop region" onPointerDown={cropDown} onPointerMove={cropMove} onPointerUp={cropUp} onPointerCancel={cropUp}>
          {region && <div className="pointer-events-none absolute border-2 border-indigo-500 bg-indigo-500/20" style={{ left: `${region.x / image.naturalWidth * 100}%`, top: `${region.y / image.naturalHeight * 100}%`, width: `${region.width / image.naturalWidth * 100}%`, height: `${region.height / image.naturalHeight * 100}%` }} />}
        </div>}
        {redactionZones.length > 0 && <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${image.naturalWidth} ${image.naturalHeight}`} aria-hidden="true">{redactionZones.map(zone => <g key={zone.id} fill={zone.mode === 'Solid' ? zone.color : '#6366f1'} fillOpacity=".28" stroke="#f43f5e" strokeWidth="2">{redactionSvg(zone)}</g>)}</svg>}
        {ocrLines.length > 0 && <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${image.naturalWidth} ${image.naturalHeight}`} style={{ pointerEvents: 'none' }} aria-label="Detected text regions">{ocrLines.map(line => <rect key={line.id} x={line.bbox.x0} y={line.bbox.y0} width={line.bbox.x1 - line.bbox.x0} height={line.bbox.y1 - line.bbox.y0} fill={selectedOcrId === line.id ? '#facc15' : '#6366f1'} fillOpacity=".22" stroke={selectedOcrId === line.id ? '#ca8a04' : '#6366f1'} strokeWidth="1" style={{ pointerEvents: 'all', cursor: 'pointer' }} onClick={() => onSelectOcr(line.id)} />)}</svg>}
        {redactionEnabled && <div className="absolute inset-0 z-20 cursor-crosshair touch-none" aria-label="Draw redaction region" onPointerDown={redactionDown} onPointerMove={redactionMove} onPointerUp={redactionUp} onPointerCancel={redactionUp}>
          {redactionPoints.length > 1 && <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${image.naturalWidth} ${image.naturalHeight}`} aria-hidden="true"><g fill="#f43f5e" fillOpacity=".2" stroke="#f43f5e" strokeWidth="2">{redactionSvg({ shape: redactionShape, points: redactionPoints })}</g></svg>}
        </div>}
        {sampleColorEnabled && <div className="absolute inset-0 z-30 cursor-crosshair touch-none" aria-label="Sample screenshot color" onPointerDown={event => onSampleColor(cropPoint(event))} />}
        {maskPainting && <div className="absolute inset-0 z-30 cursor-crosshair touch-none" aria-label="Paint background mask" onPointerDown={maskDown} onPointerMove={maskMove} onPointerUp={maskUp} onPointerCancel={maskUp}>
          {maskPoints.length > 0 && <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${image.naturalWidth} ${image.naturalHeight}`} aria-hidden="true"><polyline points={maskPoints.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#f43f5e" strokeWidth={maskBrushSize} strokeLinecap="round" strokeLinejoin="round" opacity=".6" /></svg>}
        </div>}
      </div>
      {menu && <div role="menu" aria-label="Canvas actions" className="absolute z-40 min-w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900" style={{ left: menu.x, top: menu.y }}>
        <button role="menuitem" type="button" className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={duplicateSelected}>Duplicate selected</button>
        <button role="menuitem" type="button" className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => { eraseSelected(); setMenu(null) }}>Delete selected</button>
        <button role="menuitem" type="button" className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => { instance.current?.discardActiveObject(); instance.current?.requestRenderAll(); setMenu(null) }}>Deselect</button>
      </div>}
    </div>
  </div>
}
