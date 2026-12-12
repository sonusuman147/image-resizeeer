const KEY = 'pixelfit.history.v1'
const EVENT = 'pixelfit-history-change'
const DB_NAME = 'pixelfit-history-images'
const STORE = 'outputs'
const empty = () => ({ version: 1, visits: [], exports: [], presets: [], watermarkPresets: [], favorites: [], storeImages: false, dashboardFilter: 'All' })
let cache = null
let sessionPath = ''
let sessionFiles = new Set()
let storageEpoch = 0
const makeId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`

function load() {
  if (cache) return cache
  try {
    const value = JSON.parse(localStorage.getItem(KEY))
    cache = value?.version === 1 ? {
      ...empty(), visits: Array.isArray(value.visits) ? value.visits.slice(0, 20) : [],
      exports: Array.isArray(value.exports) ? value.exports.slice(0, 50) : [],
      presets: Array.isArray(value.presets) ? value.presets.slice(0, 30) : [],
      watermarkPresets: Array.isArray(value.watermarkPresets) ? value.watermarkPresets.slice(0, 20) : [],
      favorites: Array.isArray(value.favorites) ? value.favorites.slice(0, 30) : [],
      storeImages: value.storeImages === true, dashboardFilter: typeof value.dashboardFilter === 'string' ? value.dashboardFilter : 'All',
    } : empty()
  } catch { cache = empty() }
  return cache
}

function update(change) {
  cache = change(load())
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* History remains available in this tab. */ }
  window.dispatchEvent(new Event(EVENT))
  return cache
}

export function getLocalHistory() { return load() }
export function subscribeLocalHistory(listener) {
  const onStorage = event => { if (event.key === KEY) { cache = null; listener() } }
  window.addEventListener(EVENT, listener); window.addEventListener('storage', onStorage)
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener('storage', onStorage) }
}

export function recordToolVisit(path) {
  if (!path.startsWith('/') || path === '/' || path === '/history') return
  if (sessionPath !== path) { sessionPath = path; sessionFiles = new Set() }
  update(current => ({ ...current, visits: [{ path, at: new Date().toISOString() }, ...current.visits.filter(item => item.path !== path)].slice(0, 20) }))
}

export function rememberSourceFile(file) {
  if (!file?.name || !sessionPath || file.name === 'intermediate') return
  if (sessionFiles.size >= 10) return
  sessionFiles.add(file.name.slice(0, 160))
}

function labelFor(control) {
  const label = control.closest('label')
  const text = label && [...label.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join(' ').replace(/\s+/g, ' ').trim()
  return (text || control.getAttribute('aria-label') || control.name || control.placeholder || '').slice(0, 80)
}

export function captureSettings(root = document.querySelector('[data-tool-workspace]')) {
  if (!root) return []
  const seen = new Map()
  return [...root.querySelectorAll('input,select')].filter(control => {
    const type = control.tagName === 'SELECT' ? 'select' : control.type
    return ['select', 'number', 'range', 'color', 'checkbox', 'radio'].includes(type) && !control.disabled
  }).slice(0, 80).map(control => {
    const type = control.tagName === 'SELECT' ? 'select' : control.type
    const label = labelFor(control)
    if (!label) return null
    const base = `${type}:${label.toLowerCase()}`
    const count = seen.get(base) || 0; seen.set(base, count + 1)
    const value = type === 'checkbox' || type === 'radio' ? control.checked : control.value.slice(0, 100)
    return { key: `${base}:${count}`, label, type, value }
  }).filter(Boolean)
}

function controlMap(root) {
  const seen = new Map(), map = new Map()
  for (const control of root.querySelectorAll('input,select')) {
    const type = control.tagName === 'SELECT' ? 'select' : control.type
    if (!['select', 'number', 'range', 'color', 'checkbox', 'radio'].includes(type) || control.disabled) continue
    const label = labelFor(control); if (!label) continue
    const base = `${type}:${label.toLowerCase()}`
    const count = seen.get(base) || 0; seen.set(base, count + 1)
    map.set(`${base}:${count}`, control)
  }
  return map
}

export async function applySettings(settings, root = document.querySelector('[data-tool-workspace]')) {
  if (!root || !Array.isArray(settings)) return 0
  let applied = 0
  const remaining = new Map(settings.map(item => [item.key, item]))
  for (let pass = 0; pass < 3 && remaining.size; pass++) {
    const controls = controlMap(root)
    for (const [key, item] of remaining) {
      const control = controls.get(key)
      if (!control || item.type !== (control.tagName === 'SELECT' ? 'select' : control.type)) continue
      if (item.type === 'checkbox' || item.type === 'radio') {
        if (control.checked !== item.value) control.click()
      } else if (item.type === 'select') {
        if (![...control.options].some(option => option.value === item.value)) continue
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(control, item.value)
        control.dispatchEvent(new Event('change', { bubbles: true }))
      } else {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(control, item.value)
        control.dispatchEvent(new Event('input', { bubbles: true }))
      }
      remaining.delete(key); applied++
    }
    if (remaining.size) await new Promise(resolve => setTimeout(resolve, 50))
  }
  return applied
}

export function recordExport(filename, blob) {
  if (!sessionPath || window.location.pathname !== sessionPath || !filename) return
  const id = makeId()
  const entry = { id, path: sessionPath, at: new Date().toISOString(), filename: String(filename).slice(0, 180), sourceNames: [...sessionFiles], settings: captureSettings(), size: blob.size, mime: blob.type, stored: false }
  const state = update(current => ({ ...current, exports: [entry, ...current.exports].slice(0, 50) }))
  if (state.storeImages && blob.type.startsWith('image/') && blob.size <= 10 * 1024 * 1024) {
    const epoch = storageEpoch
    saveOutput(id, blob).then(async () => {
      if (epoch !== storageEpoch || !getLocalHistory().storeImages) { await deleteOutput(id); return }
      update(current => ({ ...current, exports: current.exports.map(item => item.id === id ? { ...item, stored: true } : item) }))
    }).catch(() => {})
  }
}

export function setDashboardFilter(filter) { update(current => ({ ...current, dashboardFilter: filter })) }
export function toggleFavorite(path) { update(current => ({ ...current, favorites: current.favorites.includes(path) ? current.favorites.filter(item => item !== path) : [...current.favorites, path].slice(-30) })) }
export function savePreset(path, name, settings) {
  const label = String(name).trim().slice(0, 60)
  if (!label || !Array.isArray(settings) || !settings.length) throw new Error('Enter a preset name and choose settings first.')
  const preset = { id: makeId(), path, name: label, settings: settings.slice(0, 80), at: new Date().toISOString() }
  update(current => ({ ...current, presets: [preset, ...current.presets].slice(0, 30) }))
  return preset
}
export function saveWatermarkPreset(name, settings) {
  const label = String(name).trim().slice(0, 60)
  if (!label) throw new Error('Enter a preset name.')
  update(current => ({ ...current, watermarkPresets: [{ id: makeId(), name: label, settings: { ...settings } }, ...current.watermarkPresets].slice(0, 20) }))
}
export function deleteWatermarkPreset(id) { update(current => ({ ...current, watermarkPresets: current.watermarkPresets.filter(item => item.id !== id) })) }
export function deletePreset(id) { update(current => ({ ...current, presets: current.presets.filter(item => item.id !== id) })) }
export function clearHistory() { storageEpoch++; update(current => ({ ...current, visits: [], exports: [] })); return clearOutputs() }
export function clearAllLocalData() {
  storageEpoch++
  cache = empty()
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('pixelfit') || key.startsWith('pixelFit')) localStorage.removeItem(key)
    }
  } catch {}
  window.dispatchEvent(new Event(EVENT))
  return clearOutputs()
}
export function setImageStorage(enabled) {
  if (!enabled) storageEpoch++
  update(current => ({ ...current, storeImages: enabled === true, exports: enabled ? current.exports : current.exports.map(item => ({ ...item, stored: false })) }))
  if (!enabled) return clearOutputs()
  return Promise.resolve()
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB unavailable.')); return }
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
async function withStore(mode, action) {
  const db = await openDb()
  try { return await new Promise((resolve, reject) => { const request = action(db.transaction(STORE, mode).objectStore(STORE)); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) }) }
  finally { db.close() }
}
async function saveOutput(id, blob) { return withStore('readwrite', store => store.put(blob, id)) }
async function deleteOutput(id) { try { await withStore('readwrite', store => store.delete(id)) } catch {} }
export async function getSavedOutput(id) { return withStore('readonly', store => store.get(id)) }
export async function clearOutputs() { try { await withStore('readwrite', store => store.clear()) } catch {} }
