import { ActiveSelection, Group } from 'fabric'

export default function ScreenshotLayersPanel({ canvas, layers, selectedIds, onRefresh }) {
  function refresh() { canvas?.requestRenderAll(); onRefresh(canvas) }
  function select(objects) {
    if (!canvas) return
    canvas.discardActiveObject()
    const available = objects.filter(object => !object.layerRole && object.visible && object.selectable)
    if (available.length === 1) canvas.setActiveObject(available[0])
    else if (available.length > 1) canvas.setActiveObject(new ActiveSelection(available, { canvas }))
    refresh()
  }
  function toggleSelection(object) {
    const current = canvas.getActiveObjects().filter(item => !item.layerRole)
    select(current.includes(object) ? current.filter(item => item !== object) : [...current, object])
  }
  function reorder(object, delta) {
    const index = canvas.getObjects().indexOf(object)
    const destination = Math.max(1, Math.min(canvas.getObjects().length - 1, index + delta))
    if (index !== destination) canvas.moveObjectTo(object, destination)
    refresh()
  }
  async function duplicate(object) {
    const copy = await object.clone(['visualKind', 'layerName', 'layerRole'])
    copy.set({ left: object.left + 16, top: object.top + 16, layerName: `${object.layerName || 'Layer'} copy`, layerRole: undefined, visible: true, selectable: true, evented: true, hasControls: true })
    canvas.add(copy); select([copy])
  }
  function remove(object) {
    canvas.discardActiveObject(); canvas.remove(object); refresh()
  }
  function groupSelected() {
    const chosen = canvas.getActiveObjects().filter(object => !object.layerRole)
    if (chosen.length < 2) return
    const ordered = canvas.getObjects().filter(object => chosen.includes(object))
    const index = canvas.getObjects().indexOf(ordered[0])
    canvas.discardActiveObject(); canvas.remove(...ordered)
    const group = new Group(ordered, { layerName: 'Group' })
    canvas.insertAt(Math.max(1, index), group)
    select([group])
  }
  function ungroupSelected() {
    const group = canvas.getActiveObject()
    if (!(group instanceof Group) || group instanceof ActiveSelection || group.layerRole) return
    const index = canvas.getObjects().indexOf(group)
    canvas.discardActiveObject()
    const children = group.removeAll()
    canvas.remove(group)
    canvas.insertAt(Math.max(1, index), ...children)
    children.forEach(object => object.setCoords())
    select(children)
  }
  const canGroup = canvas?.getActiveObjects().filter(object => !object.layerRole).length >= 2
  const canUngroup = canvas?.getActiveObject() instanceof Group && !(canvas?.getActiveObject() instanceof ActiveSelection)
  return <section aria-label="Screenshot layers" className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div className="flex flex-wrap gap-2">
      <button type="button" className="studio-input text-sm" onClick={groupSelected} disabled={!canGroup}>Group selected</button>
      <button type="button" className="studio-input text-sm" onClick={ungroupSelected} disabled={!canUngroup}>Ungroup selected</button>
      <span className="self-center text-xs text-slate-500">Select multiple layers with checkboxes or Shift-click on the canvas.</span>
    </div>
    <ol className="space-y-2">{layers.map((layer, index) => {
      const { object, id, name, base } = layer
      const selected = selectedIds.includes(id)
      return <li key={id} className={`flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm ${selected ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50' : 'border-slate-200 dark:border-slate-700'}`}>
        {!base && <input type="checkbox" aria-label={`Select ${name}`} checked={selected} onChange={() => toggleSelection(object)} disabled={!object.visible || !object.selectable} />}
        <input aria-label={`Name for ${name}`} className="studio-input min-w-28 flex-1" value={name} maxLength="80" readOnly={base} onChange={event => { object.layerName = event.target.value; refresh() }} />
        {base ? <span className="text-xs text-slate-500">Protected original</span> : <>
          <button type="button" className="studio-input" aria-label={`Select layer ${name}`} onClick={() => select([object])} disabled={!object.visible || !object.selectable}>Select</button>
          <button type="button" className="studio-input" aria-label={`Bring ${name} forward`} onClick={() => reorder(object, 1)} disabled={index === 0}>↑</button>
          <button type="button" className="studio-input" aria-label={`Send ${name} backward`} onClick={() => reorder(object, -1)} disabled={index >= layers.length - 2}>↓</button>
          <button type="button" className="studio-input" aria-label={`Duplicate ${name}`} onClick={() => duplicate(object)}>Duplicate</button>
          <button type="button" className="studio-input" aria-label={`Delete ${name}`} onClick={() => remove(object)}>Delete</button>
        </>}
        <button type="button" className="studio-input" aria-label={`${object.visible ? 'Hide' : 'Show'} ${name}`} aria-pressed={!object.visible} onClick={() => { object.visible = !object.visible; if (!object.visible) canvas.discardActiveObject(); refresh() }}>{object.visible ? 'Hide' : 'Show'}</button>
        {!base && <button type="button" className="studio-input" aria-label={`${object.selectable ? 'Lock' : 'Unlock'} ${name}`} aria-pressed={!object.selectable} onClick={() => { const locked = object.selectable; object.set({ selectable: !locked, evented: !locked, hasControls: !locked }); if (locked) canvas.discardActiveObject(); refresh() }}>{object.selectable ? 'Lock' : 'Unlock'}</button>}
      </li>
    })}</ol>
    <p className="text-xs text-slate-500">Top layers render in front. The original screenshot cannot be renamed, reordered, duplicated, deleted, or unlocked.</p>
  </section>
}
