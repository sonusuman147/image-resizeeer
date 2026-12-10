import { describe, expect, it, vi } from 'vitest'
import { compressImage } from '../../src/utils/compressImage.js'

vi.mock('../../src/utils/resizeImage.js', () => ({
  validDimensions: (width, height) => width > 0 && height > 0,
  renderResizedCanvas: ({ width, height }) => ({
    toBlob(callback, mime, quality) {
      const size = mime === 'image/png' ? width * height : Math.round(width * height * (quality ?? 1))
      callback({ type: mime, size })
    },
  }),
}))

const img = { naturalWidth: 100, naturalHeight: 100 }

describe('compressImage', () => {
  it('keeps the highest allowed quality when it fits the target', async () => {
    const result = await compressImage({ img, mime: 'image/jpeg', targetBytes: 9000, minQuality: 0.4, maxQuality: 0.8 })
    expect(result).toMatchObject({ achieved: true, width: 100, height: 100 })
    expect(result.blob.size).toBe(8000)
  })

  it('reduces dimensions only when needed to meet the target', async () => {
    const result = await compressImage({ img, mime: 'image/webp', targetBytes: 3500, minQuality: 0.4, maxQuality: 0.8, reduceDimensions: true, minScale: 0.5 })
    expect(result.achieved).toBe(true)
    expect(result.width).toBeLessThan(100)
    expect(result.blob.size).toBeLessThanOrEqual(3500)
  })

  it('reports an unattainable PNG target without claiming success', async () => {
    const result = await compressImage({ img, mime: 'image/png', targetBytes: 1000 })
    expect(result).toMatchObject({ achieved: false, width: 100, height: 100 })
    expect(result.blob.type).toBe('image/png')
    expect(result.blob.size).toBe(10000)
  })

  it('rejects unsupported formats', async () => {
    await expect(compressImage({ img, mime: 'image/gif' })).rejects.toThrow('supported output format')
  })
})
