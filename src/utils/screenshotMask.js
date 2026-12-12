export function createManualMask(width, height, longestSide = 512) {
  const scale = Math.min(1, longestSide / Math.max(width, height))
  const maskWidth = Math.max(1, Math.round(width * scale))
  const maskHeight = Math.max(1, Math.round(height * scale))
  return { width: maskWidth, height: maskHeight, values: new Float32Array(maskWidth * maskHeight).fill(1) }
}

export function paintMaskStroke(mask, points, imageWidth, imageHeight, size, mode) {
  if (!mask || !points.length) return mask
  const values = mask.values.slice()
  const radius = Math.max(1, size * mask.width / imageWidth / 2)
  const samples = []
  for (let index = 0; index < points.length; index++) {
    const start = points[index], end = points[index + 1] || start
    const distance = Math.hypot((end.x - start.x) * mask.width / imageWidth, (end.y - start.y) * mask.height / imageHeight)
    const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius / 2)))
    for (let step = 0; step <= steps; step++) samples.push({ x: (start.x + (end.x - start.x) * step / steps) * mask.width / imageWidth, y: (start.y + (end.y - start.y) * step / steps) * mask.height / imageHeight })
  }
  for (const point of samples) {
    for (let y = Math.max(0, Math.floor(point.y - radius)); y <= Math.min(mask.height - 1, Math.ceil(point.y + radius)); y++) {
      for (let x = Math.max(0, Math.floor(point.x - radius)); x <= Math.min(mask.width - 1, Math.ceil(point.x + radius)); x++) {
        if (Math.hypot(x - point.x, y - point.y) <= radius) values[y * mask.width + x] = mode === 'restore' ? 1 : 0
      }
    }
  }
  return { ...mask, values }
}
