import { describe, expect, it } from 'vitest'
import { createManualMask, paintMaskStroke } from '../../src/utils/screenshotMask.js'

describe('screenshot manual masks', () => {
  it('erases and restores a brush area without mutating the previous mask', () => {
    const original = createManualMask(100, 80)
    const erased = paintMaskStroke(original, [{ x: 50, y: 40 }], 100, 80, 20, 'erase')
    expect(original.values[40 * original.width + 50]).toBe(1)
    expect(erased.values[40 * erased.width + 50]).toBe(0)
    const restored = paintMaskStroke(erased, [{ x: 50, y: 40 }], 100, 80, 20, 'restore')
    expect(restored.values[40 * restored.width + 50]).toBe(1)
  })
})
