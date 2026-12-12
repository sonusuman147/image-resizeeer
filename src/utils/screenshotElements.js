import { Circle, Ellipse, Group, Path, Polygon, Rect, Shadow, Textbox } from 'fabric'

const point = (x, y) => ({ x, y })
const regularPolygon = (sides, radius) => Array.from({ length: sides }, (_, index) => {
  const angle = -Math.PI / 2 + index * Math.PI * 2 / sides
  return point(radius + radius * Math.cos(angle), radius + radius * Math.sin(angle))
})

export function createVisualElement(kind, style, canvas) {
  const base = { fill: style.fill, stroke: style.border, strokeWidth: style.borderWidth, opacity: style.opacity / 100 }
  const background = canvas.getObjects().find(object => object.layerRole === 'background')
  const sceneWidth = background?.width || canvas.width, sceneHeight = background?.height || canvas.height
  const width = Math.max(48, Math.min(160, sceneWidth * .4))
  const height = Math.max(40, Math.min(100, sceneHeight * .35))
  let object
  switch (kind) {
    case 'Rectangle': object = new Rect({ width, height, ...base }); break
    case 'Rounded rectangle': object = new Rect({ width, height, rx: 18, ry: 18, ...base }); break
    case 'Circle': object = new Circle({ radius: Math.min(width, height) / 2, ...base }); break
    case 'Ellipse': object = new Ellipse({ rx: width / 2, ry: height / 2, ...base }); break
    case 'Triangle': object = new Polygon([point(width / 2, 0), point(width, height), point(0, height)], base); break
    case 'Polygon': object = new Polygon(regularPolygon(6, Math.min(width, height) / 2), base); break
    case 'Speech bubble':
      object = new Path(`M 14 0 L ${width - 14} 0 Q ${width} 0 ${width} 14 L ${width} ${height - 25} Q ${width} ${height - 12} ${width - 14} ${height - 12} L 34 ${height - 12} L 15 ${height} L 19 ${height - 12} Q 0 ${height - 12} 0 ${height - 25} L 0 14 Q 0 0 14 0 Z`, base)
      break
    case 'Callout box':
      object = new Group([
        new Rect({ width, height: height * .75, rx: 8, ry: 8, ...base }),
        new Polygon([point(width * .15, height * .75), point(width * .4, height * .75), point(width * .15, height)], base),
      ])
      break
    case 'Label': object = new Textbox(style.text || 'Label', { width, fontSize: 24, fontFamily: 'sans-serif', fill: style.fill, ...base, strokeWidth: 0 }); break
    case 'Checkmark':
    case 'Cross':
    case 'Warning':
    case 'Emoji':
    case 'Sticker': {
      const glyph = { Checkmark: '✓', Cross: '×', Warning: '!', Emoji: style.emoji || '😀', Sticker: style.emoji || '⭐' }[kind]
      object = new Textbox(glyph, { width: 72, fontSize: 56, textAlign: 'center', fontFamily: 'sans-serif', fill: style.fill, strokeWidth: 0, opacity: style.opacity / 100 })
      break
    }
    default: throw new Error('Unsupported visual element.')
  }
  object.set({ left: Math.max(0, (sceneWidth - object.width) / 2), top: Math.max(0, (sceneHeight - object.height) / 2), visualKind: kind, shadow: style.shadow ? new Shadow({ color: 'rgba(15,23,42,.35)', blur: 12, offsetX: 4, offsetY: 6 }) : null })
  object.setCoords()
  return object
}

export function updateVisualElement(object, style) {
  if (!object?.visualKind) return
  const update = item => {
    item.set({ fill: style.fill, stroke: item instanceof Textbox ? undefined : style.border, strokeWidth: item instanceof Textbox ? 0 : style.borderWidth })
    if (item.getObjects) item.getObjects().forEach(update)
  }
  update(object)
  object.set({ opacity: style.opacity / 100, shadow: style.shadow ? new Shadow({ color: 'rgba(15,23,42,.35)', blur: 12, offsetX: 4, offsetY: 6 }) : null })
  object.setCoords()
}
