export const SIZE_UNITS = [
  { value: 'px', label: 'Pixels (px)' },
  { value: 'percent', label: 'Percent (%)' },
  { value: 'in', label: 'Inches (in)' },
  { value: 'cm', label: 'Centimeters (cm)' },
  { value: 'mm', label: 'Millimeters (mm)' },
]

export const RESIZE_MODES = [
  { value: 'fit', label: 'Fit', description: 'Keep the whole image inside the canvas.' },
  { value: 'fill', label: 'Fill', description: 'Fill the canvas and crop the overflow.' },
  { value: 'stretch', label: 'Stretch', description: 'Fill the canvas by changing proportions.' },
]

const unitInches = { in: 1, cm: 1 / 2.54, mm: 1 / 25.4 }

export function toPixels(value, unit, dpi, sourcePixels) {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) return 0
  if (unit === 'px') return Math.round(amount)
  if (unit === 'percent') return Math.round(sourcePixels * amount / 100)
  return Math.round(amount * unitInches[unit] * dpi)
}

export function fromPixels(pixels, unit, dpi, sourcePixels) {
  if (unit === 'px') return String(pixels)
  const value = unit === 'percent' ? pixels * 100 / sourcePixels : pixels / (unitInches[unit] * dpi)
  return Number.isFinite(value) ? String(Number(value.toFixed(4))) : '0'
}
