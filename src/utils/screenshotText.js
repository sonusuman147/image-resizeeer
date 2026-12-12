import { Shadow, Textbox } from 'fabric'

export const fontCategories = {
  'Sans serif': ['Arial', 'Verdana', 'Trebuchet MS', 'sans-serif'],
  Serif: ['Georgia', 'Times New Roman'],
  Monospace: ['Courier New', 'Lucida Console'],
  Display: ['Impact', 'Comic Sans MS'],
}

export const initialTextStyle = {
  text: 'Your text here', fontFamily: 'Arial', fontSize: 32, weight: 400, color: '#ffffff',
  bold: false, italic: false, underline: false, strike: false,
  letterSpacing: 0, lineSpacing: 1.2, align: 'left', opacity: 100,
  outline: '#111827', outlineWidth: 0, shadow: false, rotation: 0,
}

export function applyTextStyle(object, style) {
  if (!(object instanceof Textbox)) return
  object.set({
    text: style.text, fontFamily: style.fontFamily, fontSize: style.fontSize,
    fill: style.color, fontWeight: style.weight,
    fontStyle: style.italic ? 'italic' : 'normal', underline: style.underline,
    linethrough: style.strike, charSpacing: style.letterSpacing * 1000 / style.fontSize,
    lineHeight: style.lineSpacing, textAlign: style.align, opacity: style.opacity / 100,
    stroke: style.outlineWidth ? style.outline : null, strokeWidth: style.outlineWidth,
    paintFirst: 'stroke', angle: style.rotation,
    shadow: style.shadow ? new Shadow({ color: 'rgba(15,23,42,.6)', blur: 8, offsetX: 3, offsetY: 4 }) : null,
  })
  object.initDimensions()
  object.setCoords()
}

export function textStyleFromObject(object) {
  return {
    text: object.text, fontFamily: object.fontFamily, fontSize: object.fontSize,
    weight: object.fontWeight === 'bold' ? 700 : Number(object.fontWeight) || 400,
    color: /^#[0-9a-f]{6}$/i.test(object.fill) ? object.fill : '#ffffff',
    bold: object.fontWeight === 'bold' || Number(object.fontWeight) >= 600, italic: object.fontStyle === 'italic',
    underline: !!object.underline, strike: !!object.linethrough,
    letterSpacing: Math.round(object.charSpacing * object.fontSize / 1000),
    lineSpacing: object.lineHeight, align: object.textAlign, opacity: Math.round(object.opacity * 100),
    outline: /^#[0-9a-f]{6}$/i.test(object.stroke) ? object.stroke : '#111827',
    outlineWidth: object.strokeWidth || 0, shadow: !!object.shadow, rotation: object.angle || 0,
  }
}

export function addTextBox(canvas, style) {
  const object = new Textbox(style.text, {
    width: Math.max(60, Math.min(320, canvas.width * .7)),
    left: Math.max(0, canvas.width * .15), top: Math.max(0, canvas.height * .3),
    editable: true, visualKind: 'Text box',
  })
  applyTextStyle(object, style)
  canvas.add(object)
  canvas.setActiveObject(object)
  canvas.requestRenderAll()
  return object
}

export async function loadLocalFont(file) {
  if (!file || file.size > 5 * 1024 * 1024 || file.size < 16) throw new Error('Choose a font file under 5 MB.')
  const extension = file.name.split('.').pop()?.toLowerCase()
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  const signature = String.fromCharCode(...bytes)
  const valid = { ttf: bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0, otf: signature === 'OTTO', woff: signature === 'wOFF', woff2: signature === 'wOF2' }
  if (!valid[extension]) throw new Error('Choose a valid TTF, OTF, WOFF, or WOFF2 font.')
  const family = `Local font ${file.name.replace(/[^a-z0-9]+/gi, ' ').trim()} ${Date.now()}`
  const url = URL.createObjectURL(file)
  try {
    const face = await new FontFace(family, `url("${url}")`).load()
    document.fonts.add(face)
    return { family, face, url }
  } catch {
    URL.revokeObjectURL(url)
    throw new Error('This font could not be loaded by the browser.')
  }
}
