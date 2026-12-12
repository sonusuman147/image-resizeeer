import { describe, expect, it } from 'vitest'
import { extractOcrLines, findSensitiveLines } from '../../src/utils/screenshotOcr.js'

describe('screenshot OCR regions', () => {
  it('keeps line positions and word confidence for canvas highlighting', () => {
    const lines = extractOcrLines({ blocks: [{ paragraphs: [{ lines: [{ text: 'user@example.com', confidence: 91.4, bbox: { x0: 4, y0: 8, x1: 120, y1: 30 }, words: [{ text: 'user@example.com', confidence: 88, bbox: { x0: 4, y0: 8, x1: 120, y1: 30 } }] }] }] }] })
    expect(lines).toEqual([{ id: 1, text: 'user@example.com', confidence: 91, bbox: { x0: 4, y0: 8, x1: 120, y1: 30 }, words: [{ text: 'user@example.com', confidence: 88, bbox: { x0: 4, y0: 8, x1: 120, y1: 30 } }] }])
    expect(findSensitiveLines(lines)[0].kind).toBe('Email address')
  })

  it('suggests phone and card-like lines without claiming complete detection', () => {
    const lines = [{ id: 1, text: '+1 212 555 0172', bbox: {} }, { id: 2, text: '4111 1111 1111 1111', bbox: {} }]
    expect(findSensitiveLines(lines).map(item => item.kind)).toContain('Phone number')
    expect(findSensitiveLines(lines).map(item => item.kind)).toContain('Card-like number')
  })
})
