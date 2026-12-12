export function rasterizeEditor(canvas, width, height) {
  canvas.discardActiveObject()
  const viewport = [...canvas.viewportTransform]
  const size = { width: canvas.width, height: canvas.height }
  const output = document.createElement('canvas')
  output.width = width; output.height = height
  try {
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0])
    canvas.setDimensions({ width, height })
    canvas.renderAll()
    output.getContext('2d').drawImage(canvas.lowerCanvasEl, 0, 0)
  } finally {
    canvas.setDimensions(size)
    canvas.setViewportTransform(viewport)
    canvas.requestRenderAll()
  }
  return output
}

function bounds(zone) {
  const xs = zone.points.map(point => point.x), ys = zone.points.map(point => point.y)
  const x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys))
  return { x, y, width: Math.max(1, Math.ceil(Math.max(...xs)) - x), height: Math.max(1, Math.ceil(Math.max(...ys)) - y) }
}

function clipZone(context, zone) {
  context.beginPath()
  if (zone.shape === 'Rectangle') {
    const box = bounds(zone)
    context.rect(box.x, box.y, box.width, box.height)
  } else {
    zone.points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y))
    context.closePath()
  }
  context.clip()
}

export function applyRedactions(source, zones, privacySafe = false) {
  const output = document.createElement('canvas')
  output.width = source.width; output.height = source.height
  const context = output.getContext('2d')
  context.drawImage(source, 0, 0)
  for (const zone of zones) {
    const box = bounds(zone)
    if (box.width < 2 || box.height < 2) continue
    const mode = privacySafe ? 'Solid' : zone.mode
    context.save()
    clipZone(context, zone)
    if (mode === 'Solid') {
      context.fillStyle = zone.color || '#111827'
      context.fillRect(box.x, box.y, box.width, box.height)
    } else {
      if (mode === 'Blur') {
        const radius = Math.max(2, Math.min(40, zone.strength))
        const pad = radius * 3
        const x = Math.max(0, box.x - pad), y = Math.max(0, box.y - pad)
        const width = Math.min(output.width - x, box.width + pad * 2), height = Math.min(output.height - y, box.height + pad * 2)
        const patch = document.createElement('canvas')
        patch.width = width; patch.height = height
        patch.getContext('2d').drawImage(output, x, y, width, height, 0, 0, width, height)
        context.filter = `blur(${radius}px)`
        context.drawImage(patch, x, y)
        context.filter = 'none'
        patch.width = patch.height = 0
      } else {
        const block = Math.max(3, Math.min(64, zone.strength))
        const small = document.createElement('canvas')
        small.width = Math.max(1, Math.ceil(box.width / block))
        small.height = Math.max(1, Math.ceil(box.height / block))
        small.getContext('2d').drawImage(output, box.x, box.y, box.width, box.height, 0, 0, small.width, small.height)
        context.imageSmoothingEnabled = false
        context.drawImage(small, 0, 0, small.width, small.height, box.x, box.y, box.width, box.height)
        if (mode === 'Mosaic') {
          context.strokeStyle = 'rgba(0,0,0,.16)'; context.lineWidth = 1
          for (let x = box.x; x < box.x + box.width; x += block) for (let y = box.y; y < box.y + box.height; y += block) context.strokeRect(x, y, block, block)
        }
        small.width = small.height = 0
      }
    }
    context.restore()
  }
  return output
}

export async function encodeCleanPng(canvas) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Could not export the redacted image.')
  return blob
}
