import { describe, expect, it } from 'vitest'
import { analyzeScreenshotPixels } from '../../src/utils/screenshotAssistant.js'

describe('local screenshot suggestions', () => {
  it('finds a visual block and bounded privacy region without modifying pixels', () => {
    const width = 100, height = 80, data = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4, block = x >= 10 && x < 90 && y >= 10 && y < 70
      data[i] = block ? 245 : 30; data[i + 1] = block ? 245 : 40; data[i + 2] = block ? 245 : 65; data[i + 3] = 255
    }
    const original = data.slice()
    const suggestions = analyzeScreenshotPixels({ data, width, height }, [{ text: 'name@example.com', bbox: { x0: 28, y0: 25, x1: 60, y1: 36 } }])
    expect(suggestions.map(item => item.type)).toEqual(expect.arrayContaining(['effects', 'crop', 'visual', 'layout', 'background', 'text', 'redaction']))
    const privateRegion = suggestions.find(item => item.type === 'redaction').region
    expect(privateRegion).toMatchObject({ x: 25, y: 22, width: 38, height: 17 })
    expect(data).toEqual(original)
  })

  it('does not invent visual or privacy findings for an empty uniform image', () => {
    const width = 32, height = 24, data = new Uint8ClampedArray(width * height * 4)
    for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = 180; data[i + 3] = 255 }
    const suggestions = analyzeScreenshotPixels({ data, width, height })
    expect(suggestions.some(item => ['crop', 'visual', 'redaction', 'text'].includes(item.type))).toBe(false)
  })
})
