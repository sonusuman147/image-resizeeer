import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { exportPages, parsePageSelection } from '../../src/utils/pdfTools.js'

describe('pdf tools', () => {
  it('parses ranges, removes duplicates, and ignores invalid pages', () => {
    expect(parsePageSelection('3, 1-2, 2, 99, nope', 4)).toEqual([0, 1, 2])
  })

  it('exports selected pages and applies page rotation', async () => {
    const source = await PDFDocument.create()
    source.addPage([200, 100]); source.addPage([300, 120])
    const blob = await exportPages([{ doc: source, indexes: [1] }], 90)
    const output = await PDFDocument.load(await blob.arrayBuffer())
    expect(output.getPageCount()).toBe(1)
    expect(output.getPage(0).getRotation().angle).toBe(90)
  })
})
