import { describe, expect, it } from 'vitest'
import { validDimensions } from '../../src/utils/resizeImage.js'
import { toPixels, fromPixels } from '../../src/utils/resizeSettings.js'
import { rotatedDimensions } from '../../src/utils/rotateImage.js'
import { initialCrop, cropDimensions } from '../../src/utils/cropImage.js'
import { resolveSettings, outputName, uniqueZipName } from '../../src/utils/batchImages.js'
import { safeFilename, safeImageSource } from '../../src/utils/safeFile.js'
import { safePdfName, placementRect } from '../../src/utils/imagePdf.js'
import { scanMetadata, hasSensitiveMetadata } from '../../src/utils/imageMetadata.js'
import { detectImageFormat } from '../../src/utils/convertImage.js'

const globalSettings = { width: '', height: '', quality: '85', targetKb: '', format: 'image/png', prefix: '', suffix: '-processed' }
const overrides = { width: '', height: '', quality: '', targetKb: '', format: '', filename: '' }

describe('image dimensions and proportions', () => {
  it('rejects zero, fractional, enormous and invalid dimensions', () => {
    expect(validDimensions(1, 1)).toBe(true)
    for (const [width, height] of [[0, 1], [1.5, 2], [16385, 1], [NaN, 5], [Infinity, 5]]) expect(validDimensions(width, height)).toBe(false)
    expect(validDimensions(16384, 16384)).toBe(false)
    expect(validDimensions(8000, 5000)).toBe(true)
  })
  it('rejects a huge PNG from its header before browser decoding', async () => {
    const header = new Uint8Array(24)
    header.set([137, 80, 78, 71, 13, 10, 26, 10])
    const view = new DataView(header.buffer)
    view.setUint32(16, 20000)
    view.setUint32(20, 20000)
    await expect(safeImageSource(new Blob([header], { type: 'image/png' }))).rejects.toThrow('too large')
  })
  it('converts percentages and physical units with DPI', () => {
    expect(toPixels(50, 'percent', 300, 800)).toBe(400)
    expect(toPixels(2, 'in', 300, 800)).toBe(600)
    expect(toPixels(2.54, 'cm', 300, 800)).toBe(300)
    expect(fromPixels(400, 'percent', 300, 800)).toBe('50')
  })
  it('expands rotated bounds without clipping and preserves crop ratios', () => {
    expect(rotatedDimensions(80, 60, 90)).toEqual({ width: 60, height: 80 })
    expect(rotatedDimensions(80, 60, 45)).toEqual({ width: 99, height: 99 })
    expect(() => rotatedDimensions(80, 60, NaN)).toThrow()
    const crop = initialCrop(800, 600, 1)
    const dimensions = cropDimensions({ naturalWidth: 800, naturalHeight: 600 }, crop, 1)
    expect(dimensions.width).toBe(dimensions.height)
  })
  it('retains aspect ratio when only one batch dimension is set', () => {
    const settings = resolveSettings({ ...globalSettings, width: '400' }, overrides, 800, 600)
    expect([settings.width, settings.height]).toEqual([400, 300])
    expect(() => resolveSettings({ ...globalSettings, width: '-1' }, overrides, 800, 600)).toThrow()
    expect(() => resolveSettings({ ...globalSettings, width: '1.5' }, overrides, 800, 600)).toThrow()
    expect(() => resolveSettings({ ...globalSettings, width: '16385' }, overrides, 800, 600)).toThrow()
  })
})

describe('privacy and output names', () => {
  it('removes path, control and direction override characters from names', () => {
    expect(safeFilename('../secret\\name\u202Egnp')).toBe('secret-name-gnp')
    expect(safeFilename('...')).toBe('download')
    expect(safeFilename('x'.repeat(200) + '.png')).toMatch(/\.png$/)
    expect(outputName('file.png', { ...globalSettings, prefix: '../' }, overrides, 'png')).not.toContain('/')
    expect(safePdfName('../../form')).toBe('form.pdf')
  })
  it('keeps ZIP names unique', () => {
    const used = new Set()
    expect(uniqueZipName('photo.png', used)).toBe('photo.png')
    expect(uniqueZipName('photo.png', used)).toBe('photo (2).png')
  })
  it('detects metadata-bearing PNG chunks and known image signatures', () => {
    const png = Uint8Array.from([137,80,78,71,13,10,26,10, 0,0,0,0, 116,69,88,116, 0,0,0,0])
    expect(scanMetadata(png).found.text).toBe(true)
    expect(hasSensitiveMetadata(scanMetadata(png).found)).toBe(true)
    expect(detectImageFormat(png)).toBe('PNG')
    expect(detectImageFormat(Uint8Array.from([1,2,3,4]))).toBeNull()
  })
  it('places fitted images within page margins', () => {
    const rect = placementRect(800, 600, { width: 210, height: 297, margin: 10, placement: 'fit' })
    expect(rect.x).toBeGreaterThanOrEqual(10)
    expect(rect.y).toBeGreaterThanOrEqual(10)
    expect(rect.width).toBeLessThanOrEqual(rect.boxWidth)
  })
})
