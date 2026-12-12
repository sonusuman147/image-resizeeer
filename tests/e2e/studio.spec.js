import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'

test('screenshot effects and beautifier preview and export without changing the source', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'effects-source.png'))
  await page.getByRole('navigation', { name: 'Editor tools' }).getByRole('button', { name: 'Effects' }).click()
  const effects = page.getByRole('region', { name: 'Screenshot effects' })
  await effects.getByRole('slider', { name: 'Brightness' }).fill('35')
  await expect(effects.getByAltText('Screenshot with current effects')).toBeVisible()
  await effects.getByRole('button', { name: 'Reset effects' }).click()
  await expect(effects.getByRole('slider', { name: 'Brightness' })).toHaveValue('0')
  await page.getByRole('navigation', { name: 'Editor tools' }).getByRole('button', { name: 'Beautify' }).click()
  const beautifier = page.getByRole('region', { name: 'Screenshot beautifier' })
  await beautifier.getByRole('combobox', { name: 'Presentation preset' }).selectOption('Social square')
  await expect(beautifier.getByAltText('Live beautified screenshot preview')).toBeVisible()
  const download = await expectDownload(page, beautifier.getByRole('button', { name: 'Download beautified PNG' }), 'png', '\x89PNG')
  expect(download.suggestedFilename()).toContain('-beautified')
  await expect(page.getByRole('complementary', { name: 'Image properties' }).getByText('120 × 80 pixels')).toBeVisible()
})

async function imageFile(page, name = 'sample.png', color = '#4f46e5') {
  const base64 = await page.evaluate(colorValue => {
    const canvas = document.createElement('canvas')
    canvas.width = 120; canvas.height = 80
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = colorValue; ctx.fillRect(0, 0, 120, 80)
    ctx.fillStyle = '#fff'; ctx.fillRect(20, 15, 35, 35)
    return canvas.toDataURL('image/png').split(',')[1]
  }, color)
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

function withTextMetadata(file) {
  const original = file.buffer
  const payload = Buffer.from('Comment\0private-location=51.50,-0.12')
  const kind = Buffer.from('tEXt')
  const chunk = Buffer.alloc(12 + payload.length)
  chunk.writeUInt32BE(payload.length, 0)
  kind.copy(chunk, 4)
  payload.copy(chunk, 8)
  let crc = 0xffffffff
  for (const byte of Buffer.concat([kind, payload])) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 8 + payload.length)
  return { ...file, buffer: Buffer.concat([original.subarray(0, -12), chunk, original.subarray(-12)]) }
}

async function upload(page, file, selector = 'input[type=file]') {
  await page.locator(selector).first().setInputFiles(file)
}

async function expectDownload(page, button, extension, signature) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()])
  expect(download.suggestedFilename()).toMatch(new RegExp(`\\.${extension}$`, 'i'))
  const contents = await readFile(await download.path())
  expect(contents.subarray(0, signature.length)).toEqual(Buffer.from(signature, 'binary'))
  return download
}

test('navigation, themes, and mobile layouts stay usable', async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    for (const route of ['/', '/resize', '/help', '/privacy', '/batch']) {
      await page.goto(route)
      await expect(page.locator('main h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 2)
    }
  }
  await page.setViewportSize({ width: 390, height: 850 })
  await page.goto('/')
  await page.getByRole('combobox', { name: 'Appearance' }).selectOption('dark')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Appearance' })).toHaveValue('dark')
  await page.getByRole('combobox', { name: 'Appearance' }).selectOption('light')
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await expect(page.getByRole('navigation', { name: 'Mobile quick navigation' })).toBeVisible()
})

test('dashboard search, filters, favorites, and shortcuts work', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('/')
  const search = page.getByRole('searchbox', { name: 'Search tools' })
  await expect(search).toBeFocused()
  await search.fill('backgrond')
  await expect(page.locator('#tools').getByRole('link', { name: /Background Remover/ })).toBeVisible()
  await expect(page.locator('#tools').getByRole('status')).toContainText('1 tool found')
  await page.keyboard.press('Escape')
  await expect(search).toHaveValue('')
  await page.getByRole('button', { name: 'Document', exact: true }).click()
  await expect(page.locator('#tools').getByRole('status')).toContainText('5 tools found')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Document', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByRole('button', { name: 'Add Resize to favorites' }).click()
  await expect(page.locator('#recent-tools').getByRole('link', { name: /Resize/ })).toBeVisible()
  await page.getByRole('button', { name: 'Favorites', exact: true }).click()
  await expect(page.locator('#tools').getByRole('status')).toContainText('1 tool found')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Favorites', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#recent-tools').getByRole('link', { name: /Resize/ }).click()
  await expect(page).toHaveURL(/\/resize$/)
  await expect(page.getByRole('heading', { name: 'Resize', exact: true })).toBeVisible()
  await page.goto('/')
  await expect(page.locator('#recent-tools').getByText('Recently used')).toBeVisible()
})

test('image uploads reject unsupported, corrupt, oversized, and unsafe SVG files', async ({ page }) => {
  await page.goto('/resize')
  await upload(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') })
  await expect(page.getByRole('alert')).toContainText('file type')
  await upload(page, { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('broken') })
  await expect(page.getByRole('alert')).toContainText('Could not read')
  await upload(page, { name: 'too-large.png', mimeType: 'image/png', buffer: Buffer.alloc(25 * 1024 * 1024 + 1) })
  await expect(page.getByRole('alert').filter({ hasText: 'over 25MB' })).toBeVisible()
  await upload(page, { name: 'bad.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg><script>alert(1)</script>') })
  await expect(page.getByRole('alert')).toContainText('malformed')
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><script>alert(1)</script><image href="https://example.invalid/private.png" width="80" height="60"/><rect width="80" height="60" fill="red"/></svg>')
  await upload(page, { name: 'unsafe.svg', mimeType: 'image/svg+xml', buffer: svg })
  await expect(page.getByRole('heading', { name: 'Resize settings' })).toBeVisible()
  const sanitized = await page.evaluate(async () => {
    const image = document.querySelector('img[alt="Original image"]') || document.querySelector('img[src^="blob:"]')
    const response = await fetch(image.src)
    return response.text()
  })
  expect(sanitized).not.toMatch(/<script|<image|example\.invalid/)
})

test('resize validates dimensions, clears old previews, and downloads the chosen format', async ({ page }) => {
  await page.goto('/resize')
  await upload(page, await imageFile(page, 'first.png'))
  await expect(page.getByRole('heading', { name: 'Resize settings' })).toBeVisible()
  await page.getByRole('spinbutton', { name: 'Width' }).fill('0')
  await expect(page.getByRole('button', { name: /Resize to/ })).toBeDisabled()
  await page.getByRole('spinbutton', { name: 'Width' }).fill('60')
  await page.locator('label').filter({ has: page.locator('input[name=output-format][value="image/jpeg"]') }).click()
  await page.getByRole('textbox', { name: /File name/ }).fill('../private\u202Egnp')
  await page.getByRole('button', { name: /Resize to/ }).click()
  const download = await expectDownload(page, page.getByRole('button', { name: 'Download image' }), 'jpg', '\xff\xd8')
  expect(download.suggestedFilename()).not.toMatch(/[\\/\u202A-\u202E]/)
  await page.getByRole('button', { name: 'Choose a different image' }).click()
  await upload(page, await imageFile(page, 'second.png', '#16a34a'))
  await expect(page.getByRole('heading', { name: 'Resize settings' })).toBeVisible()
  await expect(page.getByLabel('Workspace image')).toContainText('second.png')
})

test('compress, crop, rotate, convert, and PDF exports work', async ({ page }) => {
  const file = await (async () => { await page.goto('/compress'); return imageFile(page) })()
  await upload(page, file)
  await expect(page.getByRole('button', { name: 'Compress image' })).toBeEnabled()
  await page.getByRole('button', { name: 'Compress image' }).click()
  await expectDownload(page, page.getByRole('button', { name: 'Download image' }), 'png', '\x89PNG')
  await page.goto('/crop'); await upload(page, file)
  await expectDownload(page, page.getByRole('button', { name: 'Download crop' }), 'png', '\x89PNG')
  await page.goto('/rotate'); await upload(page, file)
  await expectDownload(page, page.getByRole('button', { name: /Download/ }).last(), 'png', '\x89PNG')
  await page.goto('/convert'); await upload(page, file)
  await page.getByRole('button', { name: 'Convert image' }).click()
  await expectDownload(page, page.getByRole('button', { name: 'Download image' }), 'png', '\x89PNG')
  await page.goto('/image-to-pdf'); await upload(page, file)
  await expectDownload(page, page.getByRole('button', { name: /Create|Download|Convert/ }).last(), 'pdf', '%PDF')
})

test('OCR extracts printed English text and exports TXT', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/ocr')
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 800; canvas.height = 180
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'; context.fillRect(0, 0, 800, 180)
    context.fillStyle = '#000'; context.font = 'bold 72px Arial'
    context.fillText('HELLO WORLD', 30, 115)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await upload(page, { name: 'printed.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
  await page.getByRole('button', { name: 'Extract text' }).click()
  await expect(page.getByRole('textbox', { name: 'Recognized text' })).toContainText('HELLO WORLD', { timeout: 90_000 })
  await expectDownload(page, page.getByRole('button', { name: 'Download TXT' }), 'txt', 'HELLO WORLD')
})

test('watermark branding presets save settings without storing logo files', async ({ page }) => {
  await page.goto('/watermark')
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('My Brand')
  await page.getByRole('textbox', { name: 'Preset name', exact: true }).fill('Brand one')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByRole('button', { name: 'Brand one', exact: true })).toBeVisible()
  const saved = await page.evaluate(() => localStorage.getItem('pixelfit.history.v1'))
  expect(saved).toContain('My Brand')
  expect(saved).not.toContain('data:image')
  await page.reload()
  await page.getByRole('button', { name: 'Brand one', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('My Brand')
})

test('crop dimensions and history match the exported image', async ({ page }) => {
  await page.goto('/crop')
  await upload(page, await imageFile(page))
  await page.getByRole('combobox', { name: 'Aspect ratio' }).selectOption('passport')
  await expect(page.getByRole('combobox', { name: 'Aspect ratio' })).toHaveValue('passport')
  await page.getByRole('spinbutton', { name: 'Crop width (px)' }).fill('70')
  await page.getByRole('spinbutton', { name: 'Crop height (px)' }).fill('60')
  await expect(page.getByRole('spinbutton', { name: 'Crop width (px)' })).toHaveValue('70')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  const download = await expectDownload(page, page.getByRole('button', { name: 'Download crop' }), 'png', '\x89PNG')
  const data = await readFile(await download.path())
  expect(data.readUInt32BE(16)).toBe(70)
  expect(data.readUInt32BE(20)).toBe(60)
})

test('converter batch exports supported images as ZIP and reports invalid files', async ({ page }) => {
  await page.goto('/convert')
  const valid = await imageFile(page, 'first.png')
  await upload(page, [valid, { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') }], 'input[aria-label="Select images for batch conversion"]')
  await page.getByRole('button', { name: 'Convert 2 images' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'recognized image signature' })).toBeVisible()
  const download = await expectDownload(page, page.getByRole('button', { name: 'Download all as ZIP' }), 'zip', 'PK')
  expect(download.suggestedFilename()).toBe('converted-images.zip')
})

test('batch keeps a failed image visible and downloads valid results as ZIP', async ({ page }) => {
  await page.goto('/batch')
  const valid = await imageFile(page, 'good.png')
  await upload(page, [valid, { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('bad') }])
  await expect(page.getByText('broken.png')).toBeVisible()
  await expect(page.getByText('Could not read this image. It may be corrupted or an unsupported format.')).toBeVisible()
  await page.getByRole('button', { name: /Process 1 images/ }).click()
  await expect(page.getByText('done', { exact: false })).toBeVisible()
  await expectDownload(page, page.getByRole('button', { name: /Download All as ZIP/ }), 'zip', 'PK')
})

test('batch reports invalid global dimensions per image', async ({ page }) => {
  await page.goto('/batch')
  await upload(page, await imageFile(page))
  await page.getByRole('spinbutton', { name: 'Width (px)' }).fill('-1')
  await page.getByRole('button', { name: /Process 1 images/ }).click()
  await expect(page.getByRole('alert')).toContainText('Width must be a positive whole number')
  await expect(page.getByRole('button', { name: /Download All as ZIP/ })).toBeDisabled()
})

test('unsupported converter input is explained without a mislabeled download', async ({ page }) => {
  await page.goto('/convert')
  await upload(page, { name: 'unknown.heic', mimeType: 'image/heic', buffer: Buffer.from('not-heic-data') })
  await expect(page.getByRole('alert')).toContainText('recognized image signature')
  await expect(page.getByRole('button', { name: 'Convert image' })).toHaveCount(0)
})

test('metadata export removes an embedded private text chunk', async ({ page }) => {
  await page.goto('/metadata')
  const file = withTextMetadata(await imageFile(page, 'with-location.png'))
  expect(file.buffer.includes(Buffer.from('private-location'))).toBe(true)
  await upload(page, file)
  await expect(page.getByText('TEXT: present')).toBeVisible()
  const download = await expectDownload(page, page.getByRole('button', { name: 'Download clean image' }), 'png', '\x89PNG')
  const clean = await readFile(await download.path())
  expect(clean.includes(Buffer.from('private-location'))).toBe(false)
  expect(clean.includes(Buffer.from('tEXt'))).toBe(false)
  await expect(page.getByRole('status')).toContainText('Verified PNG output')
})

test('background remover loads its local model and exports a PNG', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/background-remover')
  await upload(page, await imageFile(page, 'portrait.png'))
  await page.getByRole('button', { name: 'Remove background' }).click()
  await expect(page.getByRole('img', { name: 'Background removed preview' })).toBeVisible({ timeout: 90_000 })
  await expectDownload(page, page.getByRole('button', { name: 'Download image' }), 'png', '\x89PNG')
})

test('the remaining image tools accept uploads and export usable files', async ({ page }) => {
  await page.goto('/passport-photo')
  const file = await imageFile(page, 'portrait.png')
  const cases = [
    ['/passport-photo', 'Download photo', 'jpg', '\xff\xd8'],
    ['/watermark', 'Download image', 'png', '\x89PNG'],
    ['/photo-editor', 'Download edited image', 'png', '\x89PNG'],
    ['/collage', 'Download collage', 'png', '\x89PNG'],
    ['/metadata', 'Download clean image', 'png', '\x89PNG'],
  ]
  for (const [route, label, extension, signature] of cases) {
    await page.goto(route)
    await upload(page, file)
    await expect(page.getByRole('button', { name: label })).toBeEnabled()
    await expectDownload(page, page.getByRole('button', { name: label }), extension, signature)
  }
  await page.goto('/document-tools')
  await upload(page, file)
  await page.getByRole('button', { name: 'Process image' }).click()
  await expectDownload(page, page.getByRole('button', { name: 'Download', exact: true }), 'jpg', '\xff\xd8')
})

test('photo enhancement applies local auto settings and supports undo', async ({ page }) => {
  await page.goto('/photo-editor')
  await upload(page, await imageFile(page))
  await page.getByRole('button', { name: 'Auto-enhance' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'not AI' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await page.getByRole('combobox', { name: 'Preset' }).selectOption('Cinematic')
  await expect(page.getByRole('combobox', { name: 'Preset' })).toHaveValue('Cinematic')
  await page.getByRole('button', { name: 'Reset edits' }).click()
  await expect(page.getByRole('combobox', { name: 'Preset' })).toHaveValue('Original')
})

test('comparison preview supports keyboard split, zoom, and fit controls', async ({ page }) => {
  await page.goto('/resize')
  await upload(page, await imageFile(page))
  const preview = page.getByLabel('Before and after preview')
  await expect(preview).toBeVisible()
  await expect(preview).toContainText('120 × 80 px')
  await preview.getByRole('slider').focus()
  await page.keyboard.press('ArrowRight')
  await expect(preview.getByRole('slider')).toHaveValue('51')
  await preview.getByRole('button', { name: 'Zoom in' }).click()
  await expect(preview).toContainText('125%')
  await preview.getByRole('button', { name: 'Fit view' }).click()
  await expect(preview).toContainText('100%')
})

test('workspace image transfers to compatible tools and clears', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/resize')
    await upload(page, await imageFile(page, 'workspace.png'))
    await expect(page.getByRole('heading', { name: 'Resize settings' })).toBeVisible()
    await expect(page.getByLabel('Workspace image')).toContainText('120 × 80 px')
    await page.getByLabel('Workspace image').getByRole('link', { name: 'Compress' }).click()
    await expect(page.getByText('Continue with workspace.png')).toBeVisible()
    await page.getByRole('button', { name: 'Use image', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Compress image' })).toBeVisible()
    await page.getByLabel('Workspace image').getByRole('button', { name: 'Clear workspace' }).click()
    await expect(page.getByLabel('Workspace image')).toHaveCount(0)
  }
})

test('object URLs are released after repeated uploads and removal', async ({ page }) => {
  await page.addInitScript(() => {
    const active = new Set()
    const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL)
    URL.createObjectURL = blob => { const url = create(blob); active.add(url); return url }
    URL.revokeObjectURL = url => { active.delete(url); revoke(url) }
    window.__activeObjectUrls = active
  })
  await page.goto('/resize')
  await upload(page, await imageFile(page, 'one.png'))
  await expect(page.getByRole('heading', { name: 'Resize settings' })).toBeVisible()
  await page.getByRole('button', { name: 'Choose a different image' }).click()
  await upload(page, await imageFile(page, 'two.png'))
  await expect(page.getByRole('heading', { name: 'Resize settings' })).toBeVisible()
  await page.getByRole('button', { name: 'Choose a different image' }).click()
  await expect.poll(() => page.evaluate(() => window.__activeObjectUrls.size)).toBe(0)
})

test('PDF toolkit merges and extracts selected pages locally', async ({ page }) => {
  const first = await PDFDocument.create(); first.addPage([200, 100]); first.addPage([240, 120])
  const second = await PDFDocument.create(); second.addPage([300, 140])
  await page.goto('/pdf-tools')
  await upload(page, { name: 'first.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await first.save()) })
  await upload(page, { name: 'second.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await second.save()) })
  await expect(page.getByText(/first\.pdf/)).toBeVisible()
  const [merged] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Merge and download' }).click()])
  expect(merged.suggestedFilename()).toMatch(/\.pdf$/)
  await page.getByRole('tab', { name: /Split/ }).click()
  await page.getByLabel('Pages to use').fill('2')
  const [extracted] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Extract pages' }).click()])
  expect(extracted.suggestedFilename()).toMatch(/\.pdf$/)
})

test('screenshot editor imports, crops, and handles denied capture', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'screen.png'))
  await expect(page.getByLabel('Interactive screenshot canvas')).toBeVisible()
  await expect(page.getByLabel('Image properties')).toContainText('120 × 80 pixels')
  await page.getByRole('button', { name: 'Add rectangle' }).click()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  const [edited] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download edited PNG' }).click()])
  const bytes = await readFile(await edited.path())
  expect(bytes.readUInt32BE(16)).toBe(120)
  expect(bytes.readUInt32BE(20)).toBe(80)
  await page.getByRole('button', { name: 'Select region' }).click()
  const image = page.getByLabel('Drag to select crop region')
  await image.scrollIntoViewIfNeeded()
  const bounds = await image.boundingBox()
  await page.mouse.move(bounds.x + 10, bounds.y + 10)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 70, bounds.y + 50)
  await page.mouse.up()
  await page.getByRole('button', { name: 'Crop to region' }).click()
  await expect(page.getByLabel('Image properties')).toContainText('48 × 32 pixels')
  await page.evaluate(() => { navigator.mediaDevices.getDisplayMedia = async () => { throw new DOMException('Denied', 'NotAllowedError') } })
  await page.getByRole('button', { name: 'New screenshot' }).click()
  await expect(page.getByRole('alert')).toContainText('cancelled or denied')
})

test('screenshot adjustments and annotations preserve a resettable original', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'source.png'))
  await page.getByRole('button', { name: 'Adjust', exact: true }).click()
  await page.getByLabel('Crop ratio').selectOption('1:1')
  await expect(page.getByAltText('Preview of crop and rotation settings')).toBeVisible()
  await page.getByRole('button', { name: 'Apply adjustments' }).click()
  await expect(page.getByLabel('Image properties')).toContainText('80 × 80 pixels')
  await page.getByRole('button', { name: 'Reset to original' }).click()
  await expect(page.getByLabel('Image properties')).toContainText('120 × 80 pixels')
  await page.getByLabel('Rotate degrees').fill('90')
  await page.getByLabel('Crop shape').selectOption('Circle')
  await page.getByRole('button', { name: 'Apply adjustments' }).click()
  await expect(page.getByLabel('Image properties')).toContainText('80 × 120 pixels')
  await page.getByRole('button', { name: 'Reset to original' }).click()
  await expect(page.getByLabel('Image properties')).toContainText('120 × 80 pixels')
  await page.getByRole('button', { name: 'Draw', exact: true }).click()
  await page.getByRole('button', { name: 'Add step marker' }).click()
  await page.getByRole('button', { name: 'Erase selected' }).click()
  await page.getByRole('combobox', { name: 'Tool', exact: true }).selectOption('Pen')
  await expect(page.getByLabel('Interactive screenshot canvas')).toBeVisible()
})

test('screenshot visual elements can be styled, duplicated, and arranged', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'elements.png'))
  await page.getByRole('button', { name: 'Shapes', exact: true }).click()
  const panel = page.getByLabel('Visual elements')
  for (const kind of ['rectangle', 'rounded rectangle', 'circle', 'ellipse', 'triangle', 'polygon', 'speech bubble', 'callout box', 'label', 'checkmark', 'cross', 'warning', 'emoji', 'sticker']) {
    await panel.getByRole('button', { name: `Add ${kind}` }).click()
  }
  await panel.getByLabel('Fill').fill('#ff0000')
  await panel.getByLabel('Opacity').fill('70')
  await panel.getByLabel('Shadow').check()
  await panel.getByRole('button', { name: 'Duplicate selected' }).click()
  await panel.getByRole('button', { name: 'Align center' }).click()
  await panel.getByRole('button', { name: 'Distribute horizontally' }).click()
  await expect(page.getByLabel('Interactive screenshot canvas')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download edited PNG' }).click()
  expect((await download).suggestedFilename()).toContain('edited.png')
})

test('screenshot text stays editable with typography controls and validates fonts', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'text.png'))
  await page.getByRole('button', { name: 'Text', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Text properties' })
  await panel.getByRole('textbox', { name: 'Text', exact: true }).fill('Editable note')
  await panel.getByLabel('Font category').selectOption('Serif')
  await panel.getByLabel('Font size').fill('28')
  await panel.getByLabel('Font weight').selectOption('600')
  await panel.getByLabel('Bold').check()
  await panel.getByLabel('Underline').check()
  await panel.getByLabel('Rotation (degrees)').fill('12')
  await panel.getByRole('button', { name: 'Add text box' }).click()
  await expect(panel).toContainText('Editing selected text box')
  await panel.getByRole('textbox', { name: 'Text', exact: true }).fill('Revised note')
  await expect(panel.getByLabel('Font preview')).toContainText('Revised note')
  await panel.getByLabel('Upload local font').setInputFiles({ name: 'bad.woff', mimeType: 'font/woff', buffer: Buffer.from('not a font file at all') })
  await expect(page.getByRole('alert')).toContainText('valid TTF, OTF, WOFF, or WOFF2')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download edited PNG' }).click()
  expect((await download).suggestedFilename()).toContain('edited.png')
})

test('screenshot layers synchronize selection and protect the original', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'layers.png'))
  await page.getByRole('button', { name: 'Shapes', exact: true }).click()
  await page.getByRole('button', { name: 'Add circle' }).click()
  await page.getByRole('region', { name: 'Visual elements' }).getByRole('button', { name: 'Add rectangle', exact: true }).click()
  await page.getByRole('button', { name: 'Layers', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Screenshot layers' })
  await expect(panel.getByText('Protected original')).toBeVisible()
  await expect(panel.getByRole('checkbox', { name: 'Select Rectangle' })).toBeChecked()
  await panel.getByRole('textbox', { name: 'Name for Rectangle' }).fill('Callout')
  await panel.getByRole('button', { name: 'Hide Callout' }).click()
  await expect(panel.getByRole('button', { name: 'Show Callout' })).toBeVisible()
  await panel.getByRole('button', { name: 'Show Callout' }).click()
  await panel.getByRole('button', { name: 'Lock Callout' }).click()
  await expect(panel.getByRole('button', { name: 'Unlock Callout' })).toBeVisible()
  await panel.getByRole('button', { name: 'Unlock Callout' }).click()
  await panel.getByRole('button', { name: 'Duplicate Callout' }).click()
  await expect(panel.getByRole('textbox', { name: 'Name for Callout copy' })).toBeVisible()
  await panel.getByRole('button', { name: 'Send Callout copy backward' }).click()
  await panel.getByRole('checkbox', { name: 'Select Callout copy' }).check()
  await panel.getByRole('checkbox', { name: 'Select Circle' }).check()
  await panel.getByRole('button', { name: 'Group selected', exact: true }).click()
  await expect(panel.getByRole('textbox', { name: 'Name for Group' })).toBeVisible()
  await panel.getByRole('button', { name: 'Ungroup selected' }).click()
  await expect(panel.getByRole('textbox', { name: 'Name for Callout copy' })).toBeVisible()
  await panel.getByRole('button', { name: 'Delete Callout copy' }).click()
  await expect(panel.getByRole('textbox', { name: 'Name for Callout copy' })).toHaveCount(0)
  await expect(panel.getByRole('textbox', { name: 'Name for Original screenshot' })).toHaveAttribute('readonly')
  await expect(panel.getByRole('button', { name: 'Delete Original screenshot' })).toHaveCount(0)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download edited PNG' }).click()
  expect((await download).suggestedFilename()).toContain('edited.png')
})

test('screenshot privacy export burns solid redaction into a clean PNG', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(withTextMetadata(await imageFile(page, 'private.png')))
  await page.getByRole('button', { name: 'Removal', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Screenshot redaction' })
  await panel.getByLabel('Effect').selectOption('Blur')
  await panel.getByRole('button', { name: 'Select redaction regions' }).click()
  const overlay = page.getByLabel('Draw redaction region')
  const bounds = await overlay.boundingBox()
  await page.mouse.move(bounds.x + 20, bounds.y + 15)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 56, bounds.y + 51)
  await page.mouse.up()
  await expect(panel).toContainText('Selected regions (1)')
  await panel.getByRole('checkbox', { name: /Privacy-safe export/ }).check()
  await expect(panel.getByAltText('Preview of the redacted screenshot')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download privacy-clean PNG' }).click()
  const bytes = await readFile(await (await download).path())
  expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  expect(bytes.includes(Buffer.from('private-location'))).toBe(false)
  const pixel = await page.evaluate(async base64 => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width; canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    return [...context.getImageData(30, 25, 1, 1).data]
  }, bytes.toString('base64'))
  expect(pixel).toEqual([17, 24, 39, 255])
})

test('screenshot OCR recognizes and corrects positioned text locally', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/screenshot-editor')
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 800; canvas.height = 180
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'; context.fillRect(0, 0, 800, 180)
    context.fillStyle = '#000'; context.font = 'bold 72px Arial'
    context.fillText('HELLO WORLD', 30, 115)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('Import image').setInputFiles({ name: 'text.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
  await page.getByRole('button', { name: 'OCR', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Screenshot text recognition' })
  await panel.getByRole('button', { name: 'Recognize screenshot text' }).click()
  await expect(panel.getByRole('textbox', { name: 'Correct selected line' })).toHaveValue('HELLO WORLD', { timeout: 90_000 })
  await expect(page.getByLabel('Detected text regions')).toBeVisible()
  await panel.getByLabel('Correct selected line').fill('HELLO PIXELFIT')
  await expect(panel.getByRole('textbox', { name: 'Correct selected line' })).toHaveValue('HELLO PIXELFIT')
  await expect(panel.getByRole('button', { name: 'Copy selected' })).toBeEnabled()
  await expect(panel.getByRole('button', { name: 'Copy all text' })).toBeEnabled()
  await page.evaluate(() => { window.__copiedText = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { window.__copiedText = value } } }) })
  await panel.getByRole('button', { name: 'Copy selected' }).click()
  expect(await page.evaluate(() => window.__copiedText)).toBe('HELLO PIXELFIT')
  await panel.getByRole('button', { name: 'Copy all text' }).click()
  expect(await page.evaluate(() => window.__copiedText)).toContain('HELLO PIXELFIT')
})

test('screenshot redaction supports freehand blur, pixelation, and mosaic', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'effects.png'))
  await page.getByRole('button', { name: 'Removal', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Screenshot redaction' })
  await panel.getByLabel('Effect').selectOption('Blur')
  await panel.getByLabel('Region shape').selectOption('Freehand')
  await panel.getByRole('button', { name: 'Select redaction regions' }).click()
  const overlay = page.getByLabel('Draw redaction region')
  const box = await overlay.boundingBox()
  await page.mouse.move(box.x + 10, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(box.x + 50, box.y + 12)
  await page.mouse.move(box.x + 48, box.y + 50)
  await page.mouse.move(box.x + 12, box.y + 48)
  await page.mouse.up()
  await panel.getByLabel('Region shape').selectOption('Rectangle')
  for (const [effect, x] of [['Pixelate', 55], ['Mosaic', 85]]) {
    await panel.getByLabel('Effect').selectOption(effect)
    await overlay.scrollIntoViewIfNeeded()
    const current = await overlay.boundingBox()
    await page.mouse.move(current.x + x, current.y + 20)
    await page.mouse.down()
    await page.mouse.move(current.x + x + 20, current.y + 50)
    await page.mouse.up()
  }
  await expect(panel).toContainText('Selected regions (3)')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download edited PNG' }).click()
  const bytes = await readFile(await (await download).path())
  expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
})

test('screenshot OCR replacement creates editable layers and marks modified export', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/screenshot-editor')
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 800; canvas.height = 180
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'; context.fillRect(0, 0, 800, 180)
    context.fillStyle = '#000'; context.font = 'bold 72px Arial'
    context.fillText('HELLO WORLD', 30, 115)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('Import image').setInputFiles({ name: 'record.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
  await page.getByRole('button', { name: 'OCR', exact: true }).click()
  await page.getByRole('button', { name: 'Recognize screenshot text' }).click()
  const edit = page.getByRole('region', { name: 'OCR-assisted text editing' })
  await expect(edit).toBeVisible({ timeout: 90_000 })
  await edit.getByLabel('Replacement text').fill('HELLO PIXELFIT')
  await edit.getByRole('button', { name: 'Cover original text region' }).click()
  await edit.getByRole('button', { name: 'Add replacement text layer' }).click()
  await expect(page.getByText('Modified screenshot', { exact: true })).toBeVisible()
  await expect(edit.getByRole('region', { name: 'Before and after preview' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download edited PNG' }).click()
  expect((await download).suggestedFilename()).toBe('record-modified-screenshot.png')
  await page.getByRole('button', { name: 'Layers', exact: true }).click()
  const layers = page.getByRole('region', { name: 'Screenshot layers' })
  await expect(layers.getByRole('textbox', { name: 'Name for Original screenshot' })).toBeVisible()
  await expect(layers.getByRole('textbox', { name: /Modified text/ })).toBeVisible()
})

test('screenshot manual mask supports brush, undo, comparison, and transparent PNG', async ({ page }) => {
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'portrait.png'))
  await page.getByRole('button', { name: 'AI', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Screenshot AI removal' })
  await panel.getByRole('button', { name: 'Start manual mask' }).click()
  await panel.getByRole('button', { name: 'Paint mask on canvas' }).click()
  const overlay = page.getByLabel('Paint background mask')
  await overlay.scrollIntoViewIfNeeded()
  const box = await overlay.boundingBox()
  await page.mouse.move(box.x + 30, box.y + 30)
  await page.mouse.down()
  await page.mouse.move(box.x + 33, box.y + 33)
  await page.mouse.up()
  await expect(panel.getByRole('button', { name: 'Undo mask stroke' })).toBeEnabled()
  await expect(panel.getByRole('region', { name: 'Before and after preview' })).toBeVisible()
  const previewAlpha = await page.evaluate(async () => {
    const image = new Image(); image.src = document.querySelector('img[alt="Edited preview"]').src; await image.decode()
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0)
    return context.getImageData(30, 30, 1, 1).data[3]
  })
  expect(previewAlpha).toBe(0)
  const download = page.waitForEvent('download')
  await panel.getByRole('button', { name: 'Download transparent PNG' }).click()
  const bytes = await readFile(await (await download).path())
  const alpha = await page.evaluate(async base64 => {
    const image = new Image(); image.src = `data:image/png;base64,${base64}`; await image.decode()
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0)
    return context.getImageData(30, 30, 1, 1).data[3]
  }, bytes.toString('base64'))
  expect(alpha).toBe(0)
  await panel.getByRole('button', { name: 'Undo mask stroke' }).click()
  await expect(panel.getByRole('button', { name: 'Undo mask stroke' })).toBeDisabled()
  await panel.getByRole('button', { name: 'Reset background removal' }).click()
  await expect(panel.getByRole('button', { name: 'Download transparent PNG' })).toHaveCount(0)
})

test('screenshot AI reuses the local person segmentation model', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/screenshot-editor')
  await page.getByLabel('Import image').setInputFiles(await imageFile(page, 'person.png'))
  await page.getByRole('button', { name: 'AI', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Screenshot AI removal' })
  await panel.getByRole('button', { name: 'Remove person background' }).click()
  await expect(panel.getByRole('region', { name: 'Before and after preview' })).toBeVisible({ timeout: 90_000 })
  await expect(panel.getByRole('button', { name: 'Download transparent PNG' })).toBeEnabled()
})

test('custom workflow previews, saves and exports a queued batch', async ({ page }) => {
  await page.goto('/batch')
  await page.getByText('Custom workflows and multiple jobs', { exact: true }).click()
  await page.getByRole('button', { name: 'Thumbnail', exact: true }).click()
  await page.getByRole('button', { name: 'Add watermark' }).click()
  await page.getByLabel('Workflow name').fill('Thumbnails')
  await page.getByRole('button', { name: 'Save workflow' }).click()
  await page.reload()
  await page.getByText('Custom workflows and multiple jobs', { exact: true }).click()
  await page.getByLabel('Load saved workflow').selectOption('Thumbnails')
  await page.getByLabel('Workflow images').setInputFiles([await imageFile(page), await imageFile(page, 'second.png')])
  await page.getByRole('button', { name: 'Preview first image' }).click()
  await expect(page.getByAltText('Workflow output preview')).toBeVisible()
  await page.getByRole('button', { name: 'Queue job' }).click()
  const job = page.getByRole('article').filter({ hasText: 'Job 2' })
  await expect(job.getByText('Finished', { exact: false })).toBeVisible()
  await expect(job.getByRole('button', { name: 'Download', exact: true })).toHaveCount(2)
  await expectDownload(page, job.getByRole('button', { name: 'Download job ZIP' }), 'zip', 'PK')
})

test('manual masking exports a gradient without loading AI', async ({ page }) => {
  await page.goto('/background-remover')
  await upload(page, await imageFile(page))
  await page.getByText('Gradient and mask refinement').click()
  await page.getByRole('button', { name: 'Start manual mask' }).click()
  await page.getByAltText('Original image for mask painting').click()
  await page.getByRole('button', { name: 'Use gradient background' }).click()
  await expectDownload(page, page.getByRole('button', { name: 'Download image' }), 'png', '\x89PNG')
})

test('all tool pages meet automated accessibility checks', async ({ page }) => {
  test.setTimeout(120_000)
  const failures = []
  for (const route of ['/', '/help', '/resize', '/history']) {
    await page.goto(route)
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    failures.push(...result.violations.map(item => ({ route, rule: item.id, targets: item.nodes.map(node => node.target), summary: item.nodes.map(node => node.failureSummary) })))
  }
  const file = await imageFile(page)
  for (const route of ['/resize', '/compress', '/crop', '/rotate', '/convert', '/batch', '/passport-photo', '/document-tools', '/image-to-pdf', '/watermark', '/photo-editor', '/background-remover', '/metadata', '/collage']) {
    await page.goto(route)
    await upload(page, file)
    await expect(page.locator('main h1')).toBeVisible()
    const loaded = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    failures.push(...loaded.violations.map(item => ({ route, rule: item.id, targets: item.nodes.map(node => node.target), details: item.nodes.map(node => [node.html, node.failureSummary]) })))
  }
  if (failures.length) console.log('AXE_FAIL', JSON.stringify(failures))
  expect(failures).toEqual([])
})
