export const beautifyDefaults = { background: 'solid', color: '#dbeafe', color2: '#a5b4fc', padding: 72, radius: 18, shadow: 35, border: 0, borderColor: '#ffffff', frame: 'none', title: 'PixelFit Studio', aspect: 'original' }
export const beautifyPresets = {
  'Clean card': { ...beautifyDefaults },
  'Social square': { ...beautifyDefaults, background: 'gradient', color: '#312e81', color2: '#9333ea', aspect: '1:1', frame: 'browser' },
  'Presentation slide': { ...beautifyDefaults, background: 'gradient', color: '#0f172a', color2: '#334155', aspect: '16:9', frame: 'browser', padding: 96 },
  'Story portrait': { ...beautifyDefaults, background: 'gradient', color: '#f97316', color2: '#ec4899', aspect: '9:16', frame: 'phone', padding: 60 },
}
export const beautifyAspects = { original: null, '1:1': 1, '16:9': 16 / 9, '4:3': 4 / 3, '9:16': 9 / 16 }

function roundedPath(ctx, x, y, w, h, radius) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2))
}

export function renderBeautified(source, options, backgroundImage = null, maxSize = null) {
  const settings = { ...beautifyDefaults, ...options }
  const padding = Math.max(0, Math.min(500, Number(settings.padding) || 0))
  const titleHeight = settings.frame === 'browser' ? 42 : 0
  const deviceInset = settings.frame === 'phone' ? 24 : 0
  const contentWidth = source.width + 2 * (padding + deviceInset)
  const contentHeight = source.height + 2 * (padding + deviceInset) + titleHeight
  const aspect = beautifyAspects[settings.aspect] || null
  const width = aspect ? Math.max(contentWidth, Math.ceil(contentHeight * aspect)) : contentWidth
  const height = aspect ? Math.max(contentHeight, Math.ceil(contentWidth / aspect)) : contentHeight
  if (width * height > 60_000_000) throw new Error('Beautified output is too large. Reduce padding or image dimensions.')
  const scale = maxSize ? Math.min(1, maxSize / Math.max(width, height)) : 1
  const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas editing is unavailable.')
  ctx.scale(scale, scale)
  if (settings.background === 'gradient') { const gradient = ctx.createLinearGradient(0, 0, width, height); gradient.addColorStop(0, settings.color); gradient.addColorStop(1, settings.color2); ctx.fillStyle = gradient }
  else ctx.fillStyle = settings.color
  ctx.fillRect(0, 0, width, height)
  if (settings.background === 'image' && backgroundImage) {
    const iw = backgroundImage.naturalWidth, ih = backgroundImage.naturalHeight, ratio = Math.max(width / iw, height / ih)
    ctx.drawImage(backgroundImage, (width - iw * ratio) / 2, (height - ih * ratio) / 2, iw * ratio, ih * ratio)
  }
  const x = (width - source.width - 2 * deviceInset) / 2, y = (height - source.height - titleHeight - 2 * deviceInset) / 2
  const outerW = source.width + 2 * deviceInset, outerH = source.height + titleHeight + 2 * deviceInset
  ctx.save()
  ctx.shadowColor = 'rgba(15,23,42,.75)'; ctx.shadowBlur = Math.max(0, Math.min(100, Number(settings.shadow))) * 1.3; ctx.shadowOffsetY = Math.max(0, Number(settings.shadow)) * .35
  ctx.fillStyle = settings.frame === 'phone' ? '#111827' : settings.frame === 'browser' ? '#f8fafc' : settings.borderColor
  roundedPath(ctx, x, y, outerW, outerH, settings.frame === 'phone' ? 36 : Number(settings.radius)); ctx.fill(); ctx.restore()
  if (settings.frame === 'phone') { ctx.fillStyle = '#020617'; roundedPath(ctx, x + outerW / 2 - 45, y + 5, 90, 10, 5); ctx.fill() }
  if (settings.frame === 'browser') {
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x, y + titleHeight - 1, outerW, 1)
    for (const [index, color] of ['#fb7185', '#fbbf24', '#34d399'].entries()) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + 18 + index * 18, y + 21, 5, 0, Math.PI * 2); ctx.fill() }
    ctx.fillStyle = '#334155'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(settings.title || '').slice(0, 80), x + outerW / 2, y + 26, Math.max(0, outerW - 150))
  }
  const sx = x + deviceInset, sy = y + deviceInset + titleHeight
  ctx.save(); roundedPath(ctx, sx, sy, source.width, source.height, Number(settings.radius)); ctx.clip(); ctx.drawImage(source, sx, sy); ctx.restore()
  if (Number(settings.border) > 0) { ctx.strokeStyle = settings.borderColor; ctx.lineWidth = Math.min(30, Number(settings.border)); roundedPath(ctx, sx, sy, source.width, source.height, Number(settings.radius)); ctx.stroke() }
  return canvas
}
