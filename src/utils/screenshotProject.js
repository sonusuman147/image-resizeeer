export const PROJECT_VERSION = 1
export const OBJECT_PROPS = ['layerRole', 'layerName', 'layerId', 'visualKind']
const DB_NAME = 'pixelFitScreenshotProjects'
const STORE = 'projects'

export function captureCanvas(canvas) { return canvas.toObject(OBJECT_PROPS) }

export async function restoreCanvas(canvas, snapshot, sourceUrl) {
  const data = structuredClone(snapshot)
  for (const object of data.objects || []) if (object.layerRole === 'background') object.src = sourceUrl
  await canvas.loadFromJSON(data)
  const background = canvas.getObjects().find(object => object.layerRole === 'background')
  if (background) { background.selectable = false; background.evented = false; canvas.sendObjectToBack(background) }
  canvas.requestRenderAll()
}

export function makeProject({ file, canvas, settings }) {
  if (!file || !canvas) throw new Error('Import an image before saving a project.')
  const snapshot = captureCanvas(canvas)
  snapshot.objects = snapshot.objects.filter(object => object.layerRole !== 'cutout')
  return { version: PROJECT_VERSION, file: { name: file.name, type: file.type, blob: file }, canvas: snapshot, settings, savedAt: Date.now() }
}

export function validateProject(project) {
  if (project?.version !== PROJECT_VERSION || !project.file?.blob || !Array.isArray(project.canvas?.objects)) throw new Error('Invalid or unsupported screenshot project.')
  if (project.file.blob.size > 25 * 1024 * 1024) throw new Error('Project image exceeds the 25 MB limit.')
  if (project.canvas.objects.length > 1000) throw new Error('Project has too many editing objects.')
  function validateResource(value, key = '', depth = 0) {
    if (depth > 30) throw new Error('Project nesting exceeds the supported limit.')
    if (!value || typeof value !== 'object') return
    for (const [name, item] of Object.entries(value)) {
      if (['src', 'href', 'source'].includes(name) && typeof item === 'string' && !/^data:image\/(png|jpeg|webp|gif|bmp);base64,/i.test(item)) {
        if (!(name === 'src' && value.layerRole === 'background' && depth === 1)) throw new Error('Project contains an unsupported external image reference.')
      }
      validateResource(item, name, depth + 1)
    }
  }
  project.canvas.objects.forEach(object => validateResource(object, '', 1))
  return project
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transaction(mode, action) {
  const db = await openDatabase()
  try { return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode), store = tx.objectStore(STORE)
    const request = action(store)
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error || new Error('Project storage transaction was aborted.'))
    request.onerror = () => reject(request.error)
    tx.onerror = () => reject(tx.error)
  }) } finally { db.close() }
}

export async function listProjects() { return transaction('readonly', store => store.getAll()) }
export async function saveProject(project, id = crypto.randomUUID()) { validateProject(project); await transaction('readwrite', store => store.put({ ...project, id })); return id }
export async function deleteProject(id) { await transaction('readwrite', store => store.delete(id)) }
export async function clearProjects() { await transaction('readwrite', store => store.clear()) }

export async function projectToBlob(project) {
  const data = new Uint8Array(await project.file.blob.arrayBuffer())
  let binary = ''; for (let i = 0; i < data.length; i += 32768) binary += String.fromCharCode(...data.subarray(i, i + 32768))
  const packed = { ...project, file: { ...project.file, blob: btoa(binary) } }
  return new Blob([JSON.stringify(packed)], { type: 'application/json' })
}

export async function projectFromFile(file) {
  if (!file || file.size > 40 * 1024 * 1024) throw new Error('Project file is too large.')
  const packed = JSON.parse(await file.text())
  const binary = atob(packed.file?.blob || '')
  const data = Uint8Array.from(binary, value => value.charCodeAt(0))
  return validateProject({ ...packed, file: { ...packed.file, blob: new File([data], packed.file.name, { type: packed.file.type }) } })
}
