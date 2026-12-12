import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Crop, Download, ImagePlus, PanelLeftClose, PanelRightClose, RotateCcw } from 'lucide-react'
import { cropScreenshot, captureScreen } from '../utils/screenshotCapture'
import { downloadBlob, formatBytes, loadImage } from '../utils/resizeImage'
import ScreenshotCanvas from '../components/ScreenshotCanvas'
import { cropRatios, transformScreenshot } from '../utils/screenshotAdjust'
import { createVisualElement, updateVisualElement } from '../utils/screenshotElements'
import ScreenshotTextPanel from '../components/ScreenshotTextPanel'
import { addTextBox, applyTextStyle, initialTextStyle, loadLocalFont, textStyleFromObject } from '../utils/screenshotText'
import { FabricImage, Rect, Textbox } from 'fabric'
import ScreenshotLayersPanel from '../components/ScreenshotLayersPanel'
import ScreenshotRemovalPanel from '../components/ScreenshotRemovalPanel'
import ScreenshotOcrPanel from '../components/ScreenshotOcrPanel'
import { applyRedactions, encodeCleanPng, rasterizeEditor } from '../utils/screenshotRedaction'
import { createLocalOcrWorker, extractOcrLines, findSensitiveLines, sampleScreenshotColor, suggestScreenshotText } from '../utils/screenshotOcr'
import { renderBackground } from '../utils/backgroundImage'
import { createManualMask, paintMaskStroke } from '../utils/screenshotMask'
import { segmentScreenshot } from '../utils/screenshotAi'
import ScreenshotOcrEditPanel from '../components/ScreenshotOcrEditPanel'
import ScreenshotAiPanel from '../components/ScreenshotAiPanel'
import ScreenshotEffectsPanel from '../components/ScreenshotEffectsPanel'
import ScreenshotBeautifierPanel from '../components/ScreenshotBeautifierPanel'
import ScreenshotHistoryPanel from '../components/ScreenshotHistoryPanel'
import ScreenshotExportPanel from '../components/ScreenshotExportPanel'
import ScreenshotShortcutsDialog from '../components/ScreenshotShortcutsDialog'
import ScreenshotAssistantPanel from '../components/ScreenshotAssistantPanel'
import { analyzeScreenshotImage, renderAssistantPreview } from '../utils/screenshotAssistant'
import { beautifyPresets } from '../utils/screenshotBeautify'
import { captureCanvas, restoreCanvas, makeProject, projectToBlob, projectFromFile, listProjects, saveProject, deleteProject, clearProjects } from '../utils/screenshotProject'
import { renderScreenshotExport, encodeScreenshotExport } from '../utils/screenshotExport'
import { safeFilename } from '../utils/safeFile'
import { effectDefaults, hasEffects, renderScreenshotEffects } from '../utils/screenshotEffects'
import { beautifyDefaults, renderBeautified } from '../utils/screenshotBeautify'

function syncCutoutLayer(canvas, image, mask, options) {
  const base = canvas.getObjects().find(object => object.layerRole === 'background')
  const cutout = canvas.getObjects().find(object => object.layerRole === 'cutout')
  if (!mask) {
    if (cutout) { const previous = cutout.getElement(); canvas.remove(cutout); if (previous instanceof HTMLCanvasElement) previous.width = previous.height = 0 }
    if (base) base.visible = true
    canvas.requestRenderAll()
    return null
  }
  const output = renderBackground(image, mask, { mode: 'transparent', color: '#ffffff', format: 'image/png', ...options })
  if (cutout) {
    const previous = cutout.getElement()
    cutout.setElement(output)
    if (previous instanceof HTMLCanvasElement) previous.width = previous.height = 0
  } else canvas.insertAt(1, new FabricImage(output, { left: 0, top: 0, selectable: false, evented: false, layerRole: 'cutout', layerName: 'Transparent foreground' }))
  if (base) base.visible = false
  canvas.requestRenderAll()
  return output
}

const tabs = [
  { name: 'Capture', description: 'Import an image, paste it, or choose a screen, window, or tab to capture.' },
  { name: 'Adjust', path: '/photo-editor', description: 'Open brightness, contrast, and color controls.' },
  { name: 'Draw', path: '/watermark', description: 'Add a text or logo mark to your screenshot.' },
  { name: 'Shapes', description: 'Add and arrange editable shapes, callouts, labels, and stickers.' },
  { name: 'Text', description: 'Add editable text with typography, outlines, and local fonts.' },
  { name: 'Removal', description: 'Redact selected screenshot regions locally.' },
  { name: 'Effects', description: 'Apply non-destructive filters to the full screenshot or a selected region.' },
  { name: 'Beautify', description: 'Present your screenshot on a polished background or device frame.' },
  { name: 'History', description: 'Review edits and manage projects stored only with your permission.' },
  { name: 'Export', description: 'Prepare and download your finished screenshot.' },
  { name: 'Assistant', description: 'Review local suggestions before adding them to your screenshot.' },
  { name: 'AI', description: 'Remove a person background locally or refine a manual mask.' },
  { name: 'Layers', description: 'Organize, group, and protect screenshot editing objects.' },
  { name: 'OCR', description: 'Recognize screenshot text on your device.' },
]

export default function ScreenshotEditorPage() {
  const [file, setFile] = useState(null)
  const [image, setImage] = useState(null)
  const [url, setUrl] = useState('')
  const [tab, setTab] = useState('Capture')
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const [mobilePanelOpen, setMobilePanelOpen] = useState(true)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [region, setRegion] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [panMode, setPanMode] = useState(false)
  const [original, setOriginal] = useState(null)
  const [adjust, setAdjust] = useState({ ratio: '', shape: 'Rectangle', width: '', height: '', locked: false, rotation: '0', flipX: false, flipY: false })
  const [annotation, setAnnotation] = useState({ tool: 'Select', color: '#4f46e5', width: 4, opacity: 100 })
  const [adjustPreview, setAdjustPreview] = useState('')
  const [elementStyle, setElementStyle] = useState({ fill: '#6366f1', border: '#312e81', borderWidth: 2, opacity: 100, shadow: false, text: 'Label', emoji: '⭐' })
  const [textStyle, setTextStyle] = useState(initialTextStyle)
  const [customFonts, setCustomFonts] = useState([])
  const [layers, setLayers] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [redaction, setRedaction] = useState({ mode: 'Solid', shape: 'Rectangle', strength: 12, color: '#111827' })
  const [redactionDrawing, setRedactionDrawing] = useState(false)
  const [redactionZones, setRedactionZones] = useState([])
  const [privacySafe, setPrivacySafe] = useState(false)
  const [redactionPreview, setRedactionPreview] = useState('')
  const [ocrLanguage, setOcrLanguage] = useState('eng')
  const [ocrLines, setOcrLines] = useState([])
  const [selectedOcrId, setSelectedOcrId] = useState(null)
  const [ocrProgress, setOcrProgress] = useState('')
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrEdit, setOcrEdit] = useState(null)
  const [sampleTarget, setSampleTarget] = useState('')
  const [editedPreview, setEditedPreview] = useState('')
  const [previewVersion, setPreviewVersion] = useState(0)
  const [mask, setMask] = useState(null)
  const [maskHistory, setMaskHistory] = useState([])
  const [maskPainting, setMaskPainting] = useState(false)
  const [maskBrush, setMaskBrush] = useState('erase')
  const [maskBrushSize, setMaskBrushSize] = useState(24)
  const [maskOptions, setMaskOptions] = useState({ softness: 70, threshold: 50 })
  const [aiBusy, setAiBusy] = useState(false)
  const [aiProgress, setAiProgress] = useState(null)
  const [aiPreview, setAiPreview] = useState('')
  const [assistantSuggestions, setAssistantSuggestions] = useState([])
  const [assistantSelected, setAssistantSelected] = useState(null)
  const [assistantPreview, setAssistantPreview] = useState('')
  const [assistantBusy, setAssistantBusy] = useState(false)
  const [translation, setTranslation] = useState('')
  const [translationProgress, setTranslationProgress] = useState('')
  const assistantUndo = useRef([])
  const [history, setHistory] = useState({ entries: [], index: -1 })
  const [autosave, setAutosave] = useState(false)
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [exportSettings, setExportSettings] = useState({ format: 'png', filename: 'screenshot', scale: 1, quality: 90, beautify: false, transparent: false, privacySafe: false, region: false })
  const [exportPreview, setExportPreview] = useState('')
  const [exportActual, setExportActual] = useState(null)
  const [exportProgress, setExportProgress] = useState('')
  const [exportEstimate, setExportEstimate] = useState(null)
  const historyRef = useRef({ entries: [], index: -1 })
  const restoring = useRef(false)
  const pendingProject = useRef(null)
  const autosaveTimer = useRef(null)
  const preparedExport = useRef(null)
  const exportUrl = useRef(null)
  const [effects, setEffects] = useState(effectDefaults)
  const [effectRegion, setEffectRegion] = useState(null)
  const [effectSelecting, setEffectSelecting] = useState(false)
  const [effectPreview, setEffectPreview] = useState('')
  const [beautify, setBeautify] = useState(beautifyDefaults)
  const [beautifyPreview, setBeautifyPreview] = useState('')
  const [backgroundImage, setBackgroundImage] = useState(null)
  const [backgroundName, setBackgroundName] = useState('')
  const [savedPresets, setSavedPresets] = useState(() => { try { return JSON.parse(localStorage.getItem('pixelFitBeautifyPresets') || '{}') } catch { return {} } })
  const backgroundUrl = useRef(null)
  const fontsRef = useRef([])
  const aiAbort = useRef(null)
  const aiRequest = useRef(0)
  const ocrWorker = useRef(null)
  const ocrRequest = useRef(0)
  const redactionCounter = useRef(0)
  const layerCounter = useRef(0)
  const source = useRef(null)
  const request = useRef(0)
  const canvasRef = useRef(null)
  const workspaceRef = useRef(null)
  const workspaceFocused = useRef(false)
  const historyTimer = useRef(null)
  const settingsRef = useRef(null)
  settingsRef.current = { effects, effectRegion, redactionZones, privacySafe, beautify, adjust, maskOptions }
  const recordHistory = useCallback((label = 'Edit') => {
    if (restoring.current || !canvasRef.current) return
    const snapshot = { canvas: captureCanvas(canvasRef.current), settings: settingsRef.current }
    const serialized = JSON.stringify(snapshot)
    if (serialized.length > 2_000_000) return
    const current = historyRef.current
    if (current.entries[current.index]?.serialized === serialized) return
    let entries = [...current.entries.slice(0, current.index + 1), { id: crypto.randomUUID(), label, serialized }]
    while (entries.length > 20 || entries.reduce((sum, entry) => sum + entry.serialized.length, 0) > 12_000_000) entries.shift()
    historyRef.current = { entries, index: entries.length - 1 }
    setHistory(historyRef.current); setDirty(true)
  }, [])
  const scheduleHistory = useCallback((label = 'Canvas edit') => {
    window.clearTimeout(historyTimer.current)
    historyTimer.current = window.setTimeout(() => recordHistory(label), 240)
  }, [recordHistory])
  const onLayersChange = useCallback(canvas => {
    if (!canvas) { setLayers([]); return }
    const objects = canvas.getObjects()
    objects.forEach(object => {
      if (!object.layerId) object.layerId = ++layerCounter.current
      if (!object.layerName) object.layerName = object.layerRole ? 'Original screenshot' : object.visualKind || object.type || 'Object'
    })
    setLayers([...objects].reverse().map(object => ({ object, id: object.layerId, name: object.layerName, base: !!object.layerRole })))
    if (objects.some(object => !object.layerRole)) scheduleHistory('Layer change')
  }, [scheduleHistory])
  const onCanvasReady = useCallback(canvas => {
    canvasRef.current = canvas; onLayersChange(canvas)
    if (!canvas) return
    const pending = pendingProject.current
    if (pending) {
      window.setTimeout(() => {
        if (canvasRef.current !== canvas || pendingProject.current !== pending) return
        pendingProject.current = null; restoring.current = true
        restoreCanvas(canvas, pending.canvas, source.current).then(() => {
          onLayersChange(canvas); setPreviewVersion(value => value + 1)
          historyRef.current = { entries: [], index: -1 }; setHistory(historyRef.current)
        }).catch(cause => setError(`Project could not reopen. ${cause.message}`)).finally(() => { restoring.current = false; recordHistory('Opened project'); setDirty(false) })
      }, 0)
    } else { historyRef.current = { entries: [], index: -1 }; setHistory(historyRef.current); recordHistory('Original') ; setDirty(false) }
  }, [onLayersChange, recordHistory])
  const onCanvasChange = useCallback(() => { setPreviewVersion(value => value + 1); scheduleHistory('Canvas edit') }, [scheduleHistory])
  const onSelection = useCallback(object => {
    setSelected(object)
    setSelectedIds(canvasRef.current?.getActiveObjects().map(item => item.layerId) || [])
    if (object instanceof Textbox) setTextStyle(textStyleFromObject(object))
  }, [])
  const onCropRegion = useCallback(value => { if (effectSelecting) { setEffectRegion(value); setEffectSelecting(false) } else setRegion(value) }, [effectSelecting])
  useEffect(() => () => { if (backgroundUrl.current) URL.revokeObjectURL(backgroundUrl.current) }, [])
  useEffect(() => () => { request.current++; if (source.current) URL.revokeObjectURL(source.current) }, [])
  useEffect(() => () => { ocrRequest.current++; ocrWorker.current?.terminate(); aiRequest.current++; aiAbort.current?.abort() }, [])
  useEffect(() => () => { fontsRef.current.forEach(({ face, url }) => { document.fonts.delete(face); URL.revokeObjectURL(url) }) }, [])
  useEffect(() => { if (file && canvasRef.current) scheduleHistory('Settings change') }, [effects, effectRegion, redactionZones, privacySafe, beautify, adjust, maskOptions, file, scheduleHistory])
  useEffect(() => {
    preparedExport.current = null; setExportActual(null)
    if (exportUrl.current) URL.revokeObjectURL(exportUrl.current)
    exportUrl.current = null; setExportPreview('')
  }, [image, previewVersion, effects, effectRegion, redactionZones, beautify, mask, region, backgroundImage])
  useEffect(() => {
    if (!image) { setExportEstimate(null); return }
    const area = exportSettings.region && region ? region.width * region.height : image.naturalWidth * image.naturalHeight
    setExportEstimate(formatBytes(Math.max(1, Math.round(area * exportSettings.scale ** 2 * (exportSettings.format === 'png' ? 1.5 : .45)))))
  }, [image, exportSettings, region])
  useEffect(() => {
    const warn = event => { if (!dirty) return; event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  useEffect(() => { listProjects().then(setProjects).catch(() => {}) }, [])
  useEffect(() => () => { window.clearTimeout(historyTimer.current); window.clearTimeout(autosaveTimer.current); if (exportUrl.current) URL.revokeObjectURL(exportUrl.current) }, [])
  useEffect(() => {
    if (!autosave || !projectId || !dirty || !file || !canvasRef.current) return
    window.clearTimeout(autosaveTimer.current)
    autosaveTimer.current = window.setTimeout(async () => {
      try { await saveProject(makeProject({ file, canvas: canvasRef.current, settings: { ...settingsRef.current, mask } }), projectId); setProjects(await listProjects()); setDirty(false) }
      catch (cause) { setError(`Autosave failed. ${cause.message}`) }
    }, 1500)
    return () => window.clearTimeout(autosaveTimer.current)
  }, [autosave, projectId, dirty, history, file, mask])
  useEffect(() => {
    if (!file || tab !== 'Adjust') return
    let cancelled = false
    let previewUrl = ''
    const timer = window.setTimeout(async () => {
      try {
        const output = await transformScreenshot(file, { ...adjust, ratio: cropRatios[adjust.ratio] || null })
        if (cancelled) return
        previewUrl = URL.createObjectURL(output)
        setAdjustPreview(previewUrl)
      } catch { if (!cancelled) setAdjustPreview('') }
    }, 180)
    return () => { cancelled = true; window.clearTimeout(timer); if (previewUrl) URL.revokeObjectURL(previewUrl); setAdjustPreview('') }
  }, [file, adjust, tab])
  useEffect(() => {
    if (!image || !redactionZones.length || tab !== 'Removal' || !canvasRef.current) { setRedactionPreview(''); return }
    let cancelled = false
    let previewUrl = ''
    const timer = window.setTimeout(async () => {
      try {
        const flattened = rasterizeEditor(canvasRef.current, image.naturalWidth, image.naturalHeight)
        const output = applyRedactions(flattened, redactionZones, privacySafe)
        flattened.width = flattened.height = 0
        const blob = await encodeCleanPng(output)
        output.width = output.height = 0
        if (cancelled) return
        previewUrl = URL.createObjectURL(blob)
        setRedactionPreview(previewUrl)
      } catch { if (!cancelled) setRedactionPreview('') }
    }, 180)
    return () => { cancelled = true; window.clearTimeout(timer); if (previewUrl) URL.revokeObjectURL(previewUrl); setRedactionPreview('') }
  }, [image, redactionZones, privacySafe, tab, layers])
  useEffect(() => {
    if (!image || tab !== 'OCR' || !canvasRef.current) { setEditedPreview(''); return }
    let cancelled = false, previewUrl = ''
    const timer = window.setTimeout(async () => {
      try {
        const flattened = rasterizeEditor(canvasRef.current, image.naturalWidth, image.naturalHeight)
        const blob = await encodeCleanPng(flattened)
        flattened.width = flattened.height = 0
        if (cancelled) return
        previewUrl = URL.createObjectURL(blob); setEditedPreview(previewUrl)
      } catch { if (!cancelled) setEditedPreview('') }
    }, 160)
    return () => { cancelled = true; window.clearTimeout(timer); if (previewUrl) URL.revokeObjectURL(previewUrl); setEditedPreview('') }
  }, [image, tab, layers, previewVersion])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return
    if (!mask) { syncCutoutLayer(canvas, image, null, maskOptions); setAiPreview(''); return }
    let cancelled = false, previewUrl = ''
    try {
      const output = syncCutoutLayer(canvas, image, mask, maskOptions)
      output.toBlob(blob => { if (!blob || cancelled) return; previewUrl = URL.createObjectURL(blob); setAiPreview(previewUrl) }, 'image/png')
    } catch (cause) { setError(cause.message) }
    return () => { cancelled = true; if (previewUrl) URL.revokeObjectURL(previewUrl) }
  }, [image, mask, maskOptions])
  useEffect(() => {
    if (!image || !canvasRef.current || (tab !== 'Effects' && tab !== 'Beautify')) return
    let cancelled = false, previewUrl = ''
    const timer = window.setTimeout(async () => {
      let flattened, effected, output
      try {
        flattened = rasterizeEditor(canvasRef.current, image.naturalWidth, image.naturalHeight)
        effected = renderScreenshotEffects(flattened, effects, effectRegion, 900)
        output = tab === 'Beautify' ? renderBeautified(effected, beautify, backgroundImage, 950) : effected
        const blob = await encodeCleanPng(output)
        if (cancelled) return
        previewUrl = URL.createObjectURL(blob)
        if (tab === 'Beautify') setBeautifyPreview(previewUrl); else setEffectPreview(previewUrl)
      } catch (cause) { if (!cancelled) setError(cause.message) }
      finally { if (flattened) flattened.width = flattened.height = 0; if (effected && effected !== output) effected.width = effected.height = 0; if (output) output.width = output.height = 0 }
    }, 220)
    return () => { cancelled = true; window.clearTimeout(timer); if (previewUrl) URL.revokeObjectURL(previewUrl); setEffectPreview(''); setBeautifyPreview('') }
  }, [image, tab, effects, effectRegion, beautify, backgroundImage, previewVersion])
  useEffect(() => {
    const suggestion = assistantSuggestions.find(item => item.id === assistantSelected)
    if (!image || !suggestion || tab !== 'Assistant') { setAssistantPreview(''); return }
    let cancelled = false, previewUrl = ''
    const timer = window.setTimeout(async () => {
      let canvas
      try {
        canvas = renderAssistantPreview(image, suggestion, ocrLines, { effects })
        const blob = await encodeCleanPng(canvas)
        if (cancelled) return
        previewUrl = URL.createObjectURL(blob); setAssistantPreview(previewUrl)
      } catch (cause) { if (!cancelled) setError(`Suggestion preview failed. ${cause.message}`) }
      finally { if (canvas) canvas.width = canvas.height = 0 }
    }, 100)
    return () => { cancelled = true; window.clearTimeout(timer); if (previewUrl) URL.revokeObjectURL(previewUrl); setAssistantPreview('') }
  }, [image, assistantSuggestions, assistantSelected, ocrLines, effects, tab])

  async function importFile(nextFile, preserveOriginal = false) {
    if (!nextFile) return
    const id = ++request.current
    setBusy(true); setError('')
    try {
      const loaded = await loadImage(nextFile)
      if (id !== request.current) { URL.revokeObjectURL(loaded.url); return }
      if (source.current) URL.revokeObjectURL(source.current)
      source.current = loaded.url
      ocrRequest.current++; ocrWorker.current?.terminate(); ocrWorker.current = null
      aiRequest.current++; aiAbort.current?.abort(); aiAbort.current = null
      setFile(nextFile); setImage(loaded.img); setUrl(loaded.url); setRegion(null); setSelecting(false); setEffectRegion(null); setEffectSelecting(false); setEffects(effectDefaults); setSelected(null); setSelectedIds([])
      setAssistantSuggestions([]); setAssistantSelected(null); assistantUndo.current = []; setTranslation(''); setTranslationProgress('')
      setRedactionZones([]); setRedactionDrawing(false); setOcrLines([]); setSelectedOcrId(null); setOcrProgress(''); setOcrBusy(false)
      setOcrEdit(null); setSampleTarget(''); setMask(null); setMaskHistory([]); setMaskPainting(false); setAiBusy(false); setAiProgress(null)
      if (!preserveOriginal) { setOriginal(nextFile); setProjectId(null); setAutosave(false); setExportSettings(current => ({ ...current, filename: nextFile.name.replace(/\.[^.]+$/, '') })) }
    } catch (cause) { if (id === request.current) setError(cause.message) }
    finally { if (id === request.current) setBusy(false) }
  }

  async function capture() {
    setBusy(true); setError('')
    try { await importFile(await captureScreen()) }
    catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }

  async function applyCrop() {
    if (!region || !file) return
    setBusy(true); setError('')
    try { await importFile(await cropScreenshot(file, { x: region.x / image.naturalWidth, y: region.y / image.naturalHeight, width: region.width / image.naturalWidth, height: region.height / image.naturalHeight }), true) }
    catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }
  function paste(event) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
    const item = [...(event.clipboardData?.items || [])].find(entry => entry.type.startsWith('image/'))
    if (item) { event.preventDefault(); void importFile(item.getAsFile()) }
  }
  const active = tabs.find(item => item.name === tab)
  const sensitiveSuggestions = findSensitiveLines(ocrLines)
  function addRedactionRegion(region, options = redaction) {
    setRedactionZones(current => [...current, { ...region, mode: options.mode, color: options.color, strength: options.strength, id: ++redactionCounter.current }])
  }
  function analyzeAssistant(lines = ocrLines) {
    if (!image) return
    setAssistantBusy(true); setError('')
    try {
      const next = analyzeScreenshotImage(image, lines).map(item => ({ ...item, status: 'suggested' }))
      setAssistantSuggestions(next); setAssistantSelected(next[0]?.id || null); assistantUndo.current = []
    } catch (cause) { setError(`Local analysis failed. ${cause.message}`) }
    finally { setAssistantBusy(false) }
  }
  function applyAssistantSuggestion(item) {
    if (!item || item.status !== 'suggested') return
    assistantUndo.current = [...assistantUndo.current, { id: item.id, effects, beautify, region, redactionZones, tab }].slice(-10)
    if (item.type === 'effects') setEffects(current => ({ ...current, ...item.values }))
    if (item.type === 'crop' || item.type === 'visual') { setRegion(item.region); setSelecting(false) }
    if (item.type === 'layout') setBeautify(beautifyPresets[item.preset])
    if (item.type === 'background') setBeautify(current => ({ ...current, background: 'solid', color: item.color }))
    if (item.type === 'redaction') { const { x, y, width, height } = item.region; addRedactionRegion({ shape: 'Rectangle', points: [{ x, y }, { x: x + width, y: y + height }] }, { ...redaction, mode: 'Solid' }) }
    if (item.type === 'text') setTab('OCR')
    setAssistantSuggestions(current => current.map(value => value.id === item.id ? { ...value, status: 'applied' } : value))
  }
  function rejectAssistantSuggestion(item) {
    if (item?.status === 'suggested') setAssistantSuggestions(current => current.map(value => value.id === item.id ? { ...value, status: 'rejected' } : value))
  }
  function undoAssistantSuggestion() {
    const previous = assistantUndo.current.pop()
    if (!previous) return
    setEffects(previous.effects); setBeautify(previous.beautify); setRegion(previous.region); setRedactionZones(previous.redactionZones); setTab(previous.tab)
    setAssistantSuggestions(current => current.map(value => value.id === previous.id ? { ...value, status: 'suggested' } : value))
  }
  async function translateAssistant(target) {
    if (!ocrLines.length || !window.Translator?.create) return
    if (ocrLanguage !== 'eng') { setError('Local translation currently expects English OCR text.'); return }
    setAssistantBusy(true); setTranslation(''); setTranslationProgress('Checking local translation support…'); setError('')
    let translator
    try {
      const options = { sourceLanguage: 'en', targetLanguage: target }
      const availability = await window.Translator.availability?.(options)
      if (availability === 'unavailable') throw new Error('This language pair is unavailable in this browser.')
      setTranslationProgress(availability === 'downloadable' ? 'Downloading the browser language model…' : 'Translating on this device…')
      translator = await window.Translator.create(options)
      setTranslation(await translator.translate(ocrLines.map(line => line.text).join('\n')))
      setTranslationProgress('Translation ready. Review the result for accuracy.')
    } catch (cause) { setTranslationProgress(''); setError(`Local translation failed. ${cause.message}`) }
    finally { translator?.destroy?.(); setAssistantBusy(false) }
  }
  async function recognizeScreenshot() {
    if (!image || ocrBusy) return
    const id = ++ocrRequest.current
    setOcrBusy(true); setError(''); setOcrProgress('Loading OCR engine and language data…')
    let worker
    try {
      worker = await createLocalOcrWorker(ocrLanguage, value => { if (id === ocrRequest.current) setOcrProgress(value) })
      if (id !== ocrRequest.current) return
      ocrWorker.current = worker
      const result = await worker.recognize(image, {}, { text: true, blocks: true })
      if (id !== ocrRequest.current) return
      const lines = extractOcrLines(result.data)
      setOcrLines(lines); setSelectedOcrId(lines[0]?.id || null)
      if (tab === 'Assistant') analyzeAssistant(lines)
      setOcrEdit(lines[0] ? suggestScreenshotText(image, lines[0]) : null)
      setOcrProgress(lines.length ? `Recognition complete · ${lines.length} lines · ${Math.round(result.data.confidence || 0)}% overall confidence` : 'No positioned text detected. Try a clearer screenshot.')
    } catch (cause) { if (id === ocrRequest.current) setError(`OCR could not finish. ${cause.message || cause}`) }
    finally { try { await worker?.terminate() } catch { /* worker may already be stopped after image replacement */ } if (ocrWorker.current === worker) ocrWorker.current = null; if (id === ocrRequest.current) setOcrBusy(false) }
  }
  async function copyOcrText(selectedOnly = false) {
    const value = selectedOnly ? ocrLines.find(line => line.id === selectedOcrId)?.text : ocrLines.map(line => line.text).join('\n')
    if (!value) return
    try { await navigator.clipboard.writeText(value); setOcrProgress(selectedOnly ? 'Copied selected text' : 'Copied all text') }
    catch { setError('Clipboard access is unavailable. Select and copy the text manually.') }
  }
  function addSensitiveSuggestion(item) {
    const pad = 3
    addRedactionRegion({ shape: 'Rectangle', points: [{ x: Math.max(0, item.bbox.x0 - pad), y: Math.max(0, item.bbox.y0 - pad) }, { x: Math.min(image.naturalWidth, item.bbox.x1 + pad), y: Math.min(image.naturalHeight, item.bbox.y1 + pad) }] }, { ...redaction, mode: 'Solid' })
  }
  function selectOcrLine(id) {
    setSelectedOcrId(id)
    const line = ocrLines.find(item => item.id === id)
    if (line) setOcrEdit(suggestScreenshotText(image, line))
  }
  function correctOcrLine(id, value) {
    setOcrLines(current => current.map(line => line.id === id ? { ...line, text: value } : line))
    if (id === selectedOcrId) setOcrEdit(current => current ? { ...current, text: value } : current)
  }
  function sampleOcrColor(point) {
    if (!sampleTarget || !image) return
    const color = sampleScreenshotColor(image, point.x, point.y)
    setOcrEdit(current => current ? { ...current, [sampleTarget === 'text' ? 'color' : 'background']: color } : current)
    setSampleTarget('')
  }
  function coverOcrRegion() {
    const line = ocrLines.find(item => item.id === selectedOcrId)
    const canvas = canvasRef.current
    if (!line || !ocrEdit || !canvas) return
    const { x0, y0, x1, y1 } = line.bbox
    const cover = new Rect({ left: Math.max(0, x0 - 2), top: Math.max(0, y0 - 2), width: Math.max(1, x1 - x0 + 4), height: Math.max(1, y1 - y0 + 4), fill: ocrEdit.background, strokeWidth: 0, visualKind: 'Manual cleanup', layerName: 'Manual cleanup · edited' })
    const cutoutIndex = canvas.getObjects().findIndex(object => object.layerRole === 'cutout')
    canvas.insertAt(cutoutIndex < 0 ? 1 : cutoutIndex + 1, cover)
    canvas.setActiveObject(cover); canvas.requestRenderAll(); setPreviewVersion(value => value + 1)
  }
  function addOcrReplacement() {
    const canvas = canvasRef.current
    if (!canvas || !ocrEdit) return
    const style = { ...initialTextStyle, ...ocrEdit, fontSize: Math.max(8, Math.min(400, Number(ocrEdit.fontSize) || 8)), letterSpacing: Number(ocrEdit.letterSpacing) || 0 }
    const object = addTextBox(canvas, style)
    object.set({ left: ocrEdit.x, top: ocrEdit.y, width: Math.max(30, ocrEdit.width + 12), angle: ocrEdit.rotation, visualKind: 'OCR replacement text', layerName: 'Modified text · not original' })
    object.initDimensions(); object.setCoords(); canvas.requestRenderAll(); onLayersChange(canvas); setPreviewVersion(value => value + 1)
  }
  function cancelAi() { aiRequest.current++; aiAbort.current?.abort(); aiAbort.current = null; setAiBusy(false); setAiProgress(null) }
  async function processAi() {
    if (!image || aiBusy) return
    const id = ++aiRequest.current
    const controller = new AbortController(); aiAbort.current = controller
    setAiBusy(true); setError(''); setAiProgress({ phase: 'Preparing local model', percent: null })
    try {
      const result = await segmentScreenshot(image, value => { if (id === aiRequest.current) setAiProgress(value) }, controller.signal)
      if (id !== aiRequest.current) return
      setMaskHistory(current => mask ? [...current, mask].slice(-10) : current)
      setMask(result); setMaskPainting(false)
    } catch (cause) { if (id === aiRequest.current && cause.name !== 'AbortError') setError(cause.message) }
    finally { if (id === aiRequest.current) { setAiBusy(false); setAiProgress(null); aiAbort.current = null } }
  }
  function paintMask(points) {
    if (!mask || !image) return
    setMaskHistory(current => [...current, mask].slice(-10))
    setMask(paintMaskStroke(mask, points, image.naturalWidth, image.naturalHeight, Math.max(2, Math.min(200, maskBrushSize)), maskBrush))
  }
  function undoMask() {
    if (!maskHistory.length) return
    setMask(maskHistory.at(-1)); setMaskHistory(current => current.slice(0, -1))
  }
  function resetAi() { cancelAi(); setMask(null); setMaskHistory([]); setMaskPainting(false) }
  async function applyAdjust() {
    if (!file) return
    setBusy(true); setError('')
    try { await importFile(await transformScreenshot(file, { ...adjust, ratio: cropRatios[adjust.ratio] || null }), true) }
    catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }
  function changeDimension(key, value) {
    setAdjust(current => {
      const next = { ...current, [key]: value }
      if (current.locked && image && Number(value) > 0) {
        const ratio = current.ratio && cropRatios[current.ratio] ? cropRatios[current.ratio] : image.naturalWidth / image.naturalHeight
        next[key === 'width' ? 'height' : 'width'] = String(Math.round(key === 'width' ? Number(value) / ratio : Number(value) * ratio))
      }
      return next
    })
  }
  function changeTextStyle(key, value) {
    const next = { ...textStyle, [key]: value }
    if (key === 'bold') next.weight = value ? 700 : 400
    if (key === 'weight') next.bold = Number(value) >= 600
    if (key === 'fontSize') next.fontSize = Math.max(8, Math.min(400, Number(value) || 8))
    if (key === 'lineSpacing') next.lineSpacing = Math.max(.5, Math.min(4, Number(value) || .5))
    setTextStyle(next)
    const canvas = canvasRef.current
    const object = canvas?.getActiveObject()
    if (object instanceof Textbox) { applyTextStyle(object, next); canvas.requestRenderAll(); scheduleHistory('Text style') }
  }
  function addText() {
    const canvas = canvasRef.current
    if (canvas) setSelected(addTextBox(canvas, textStyle))
  }
  async function uploadFont(file) {
    if (!file) return
    setError('')
    try {
      const loaded = await loadLocalFont(file)
      fontsRef.current.push(loaded)
      setCustomFonts(current => [...current, loaded])
      changeTextStyle('fontFamily', loaded.family)
    } catch (cause) { setError(cause.message) }
  }
  function addElement(kind) {
    const canvas = canvasRef.current
    if (!canvas) return
    const object = createVisualElement(kind, elementStyle, canvas)
    canvas.add(object); canvas.setActiveObject(object); canvas.requestRenderAll(); setSelected(object)
  }
  function changeElementStyle(key, value) {
    const next = { ...elementStyle, [key]: value }
    setElementStyle(next)
    const canvas = canvasRef.current
    const object = canvas?.getActiveObject()
    if (object?.visualKind) {
      updateVisualElement(object, next)
      if (key === 'text' && object.visualKind === 'Label') object.set('text', value)
      if (key === 'emoji' && ['Emoji', 'Sticker'].includes(object.visualKind)) object.set('text', value)
      canvas.requestRenderAll(); setSelected(object); scheduleHistory('Element style')
    }
  }
  async function duplicateElement() {
    const canvas = canvasRef.current
    const object = canvas?.getActiveObject()
    if (!object?.visualKind) return
    const copy = await object.clone(['visualKind'])
    copy.set({ left: object.left + 20, top: object.top + 20, visualKind: object.visualKind })
    canvas.add(copy); canvas.setActiveObject(copy); canvas.requestRenderAll(); setSelected(copy)
  }
  function arrangeElements(action) {
    const canvas = canvasRef.current
    if (!canvas) return
    const chosen = canvas.getActiveObjects().filter(object => object.visualKind)
    const objects = chosen.length ? chosen : canvas.getObjects().filter(object => object.visualKind)
    if (!objects.length) return
    const bounds = object => object.getBoundingRect()
    if (action === 'distribute-h' || action === 'distribute-v') {
      if (objects.length < 3) return
      const horizontal = action === 'distribute-h'
      const sorted = [...objects].sort((a, b) => horizontal ? bounds(a).left - bounds(b).left : bounds(a).top - bounds(b).top)
      const first = bounds(sorted[0]), last = bounds(sorted.at(-1))
      const start = horizontal ? first.left + first.width / 2 : first.top + first.height / 2
      const end = horizontal ? last.left + last.width / 2 : last.top + last.height / 2
      sorted.slice(1, -1).forEach((object, index) => {
        const box = bounds(object)
        const center = start + (end - start) * (index + 1) / (sorted.length - 1)
        object.set(horizontal ? { left: object.left + center - (box.left + box.width / 2) } : { top: object.top + center - (box.top + box.height / 2) })
        object.setCoords()
      })
    } else {
      objects.forEach(object => {
        const box = bounds(object)
        const target = action === 'left' ? { left: object.left - box.left } : action === 'center' ? { left: object.left + image.naturalWidth / 2 - (box.left + box.width / 2) } : action === 'right' ? { left: object.left + image.naturalWidth - (box.left + box.width) } : action === 'top' ? { top: object.top - box.top } : action === 'middle' ? { top: object.top + image.naturalHeight / 2 - (box.top + box.height / 2) } : { top: object.top + image.naturalHeight - (box.top + box.height) }
        object.set(target); object.setCoords()
      })
    }
    canvas.requestRenderAll()
    scheduleHistory('Arrange elements')
  }
  async function chooseBeautifyBackground(nextFile) {
    if (!nextFile) return
    try {
      const loaded = await loadImage(nextFile)
      if (backgroundUrl.current) URL.revokeObjectURL(backgroundUrl.current)
      backgroundUrl.current = loaded.url
      setBackgroundImage(loaded.img); setBackgroundName(nextFile.name); setError('')
    } catch (cause) { setError(cause.message) }
  }
  function saveBeautifyPreset() {
    const name = window.prompt('Preset name')?.trim()
    if (!name) return
    const next = { ...savedPresets, [name]: beautify }
    localStorage.setItem('pixelFitBeautifyPresets', JSON.stringify(next)); setSavedPresets(next)
  }
  function deleteBeautifyPreset() {
    const name = window.prompt('Saved preset name to delete')?.trim()
    if (!name || !savedPresets[name]) return
    const next = { ...savedPresets }; delete next[name]
    localStorage.setItem('pixelFitBeautifyPresets', JSON.stringify(next)); setSavedPresets(next)
  }
  async function jumpHistory(index) {
    const entry = historyRef.current.entries[index]
    if (!entry || !canvasRef.current || !source.current) return
    window.clearTimeout(historyTimer.current); restoring.current = true; setBusy(true)
    try {
      const snapshot = JSON.parse(entry.serialized)
      await restoreCanvas(canvasRef.current, snapshot.canvas, source.current)
      const settings = snapshot.settings
      setEffects(settings.effects); setEffectRegion(settings.effectRegion); setRedactionZones(settings.redactionZones)
      setPrivacySafe(settings.privacySafe); setBeautify(settings.beautify); setAdjust(settings.adjust); setMaskOptions(settings.maskOptions)
      historyRef.current = { ...historyRef.current, index }; setHistory(historyRef.current)
      onLayersChange(canvasRef.current); setPreviewVersion(value => value + 1); setDirty(true)
    } catch (cause) { setError(`Could not restore this edit. ${cause.message}`) }
    finally { restoring.current = false; setBusy(false) }
  }
  async function saveCurrentProject() {
    if (!file || !canvasRef.current) return
    setBusy(true); setError('')
    try { const id = await saveProject(makeProject({ file, canvas: canvasRef.current, settings: { ...settingsRef.current, mask } }), projectId || undefined); setProjectId(id); setProjects(await listProjects()); setDirty(false) }
    catch (cause) { setError(`Project could not be saved. ${cause.message}`) }
    finally { setBusy(false) }
  }
  async function downloadProject() {
    if (!file || !canvasRef.current) return
    setBusy(true); setError('')
    try { downloadBlob(await projectToBlob(makeProject({ file, canvas: canvasRef.current, settings: { ...settingsRef.current, mask } })), safeFilename(file.name.replace(/\.[^.]+$/, ''), 'screenshot') + '.pixelproj'); setDirty(false) }
    catch (cause) { setError(`Project file could not be created. ${cause.message}`) }
    finally { setBusy(false) }
  }
  async function openProject(project) {
    try {
      const next = project.file?.blob ? project : await projectFromFile(project)
      pendingProject.current = next
      await importFile(next.file.blob)
      setEffects(next.settings.effects || effectDefaults); setEffectRegion(next.settings.effectRegion || null); setRedactionZones(next.settings.redactionZones || [])
      setPrivacySafe(!!next.settings.privacySafe); setBeautify(next.settings.beautify || beautifyDefaults); setAdjust(next.settings.adjust || adjust)
      if (next.settings.mask) setMask({ ...next.settings.mask, values: new Float32Array(Object.values(next.settings.mask.values)) })
      setProjectId(next.id || null); setDirty(false); setTab('History')
    } catch (cause) { pendingProject.current = null; restoring.current = false; setError(`Project could not open. ${cause.message}`) }
  }
  async function removeProject(id) {
    try { await deleteProject(id); setProjects(await listProjects()); if (projectId === id) { setProjectId(null); setAutosave(false) } }
    catch (cause) { setError(`Project could not be deleted. ${cause.message}`) }
  }
  async function removeAllProjects() {
    try { await clearProjects(); setProjects([]); setProjectId(null); setAutosave(false) }
    catch (cause) { setError(`Projects could not be cleared. ${cause.message}`) }
  }
  function changeExportSettings(next) { setExportSettings(next); preparedExport.current = null; setExportActual(null); setExportProgress(''); if (exportUrl.current) URL.revokeObjectURL(exportUrl.current); exportUrl.current = null; setExportPreview('') }
  async function prepareExport() {
    if (!file || !canvasRef.current) return
    setBusy(true); setError(''); setExportProgress('Rendering final canvas…')
    let output
    try {
      output = renderScreenshotExport({ canvas: canvasRef.current, image, mask, maskOptions, effects, effectRegion, redactionZones, beautify, backgroundImage, settings: exportSettings, region })
      setExportProgress('Encoding file…')
      const blob = await encodeScreenshotExport(output, exportSettings)
      preparedExport.current = blob
      setExportActual(formatBytes(blob.size))
      setExportEstimate(formatBytes(Math.round(output.width * output.height * (exportSettings.format === 'png' ? 1.5 : .45))))
      if (exportUrl.current) URL.revokeObjectURL(exportUrl.current)
      const previewBlob = await new Promise(resolve => output.toBlob(resolve, 'image/png'))
      exportUrl.current = URL.createObjectURL(previewBlob); setExportPreview(exportUrl.current)
      setExportProgress('Ready to download, copy, or share.')
    } catch (cause) { setError(`Export failed. ${cause.message}`); setExportProgress('') }
    finally { if (output) output.width = output.height = 0; setBusy(false) }
  }
  function exportName() { return safeFilename(exportSettings.filename || 'screenshot', 'screenshot').replace(/\.[^.]+$/, '') + '.' + (exportSettings.format === 'jpeg' ? 'jpg' : exportSettings.format) }
  function downloadPrepared() { if (preparedExport.current) { downloadBlob(preparedExport.current, exportName()); setExportProgress('Download started.') } }
  async function copyPrepared() {
    if (!preparedExport.current) return
    try { if (exportSettings.format === 'pdf') throw new Error('Choose an image format to copy.'); let png = preparedExport.current; if (exportSettings.format !== 'png') { const bitmap = await createImageBitmap(preparedExport.current); const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height; canvas.getContext('2d').drawImage(bitmap, 0, 0); bitmap.close(); png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); canvas.width = canvas.height = 0 } await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); setExportProgress('Image copied to clipboard.') }
    catch (cause) { setError(`Clipboard unavailable. ${cause.message}`) }
  }
  async function sharePrepared() {
    if (!preparedExport.current) return
    try { const shareFile = new File([preparedExport.current], exportName(), { type: preparedExport.current.type }); if (!navigator.canShare?.({ files: [shareFile] })) throw new Error('File sharing is unsupported on this device.'); await navigator.share({ files: [shareFile] }); setExportProgress('Shared successfully.') }
    catch (cause) { if (cause.name !== 'AbortError') setError(`Sharing unavailable. ${cause.message}`) }
  }
  useEffect(() => {
    const shortcut = event => {
      if (!workspaceFocused.current || !(event.ctrlKey || event.metaKey) || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || event.target?.isContentEditable) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      event.preventDefault(); void jumpHistory(historyRef.current.index + (key === 'y' || event.shiftKey ? 1 : -1))
    }
    const outside = event => { if (!workspaceRef.current?.contains(event.target)) workspaceFocused.current = false }
    window.addEventListener('keydown', shortcut)
    window.addEventListener('pointerdown', outside)
    return () => { window.removeEventListener('keydown', shortcut); window.removeEventListener('pointerdown', outside) }
  })
  async function downloadEdited(transparent = false, beautified = false) {
    const canvas = canvasRef.current
    if (!canvas || !file) return
    setBusy(true); setError('')
    const base = canvas.getObjects().find(object => object.layerRole === 'background')
    const wasVisible = base?.visible
    try {
      let flattened
      if (mask && (transparent || base?.visible === false)) {
        flattened = renderBackground(image, mask, { mode: 'transparent', color: '#ffffff', format: 'image/png', ...maskOptions })
        const cutout = canvas.getObjects().find(object => object.layerRole === 'cutout')
        const cutoutVisible = cutout?.visible
        if (base) base.visible = false
        if (cutout) cutout.visible = false
        try {
          const overlays = rasterizeEditor(canvas, image.naturalWidth, image.naturalHeight)
          flattened.getContext('2d').drawImage(overlays, 0, 0)
          overlays.width = overlays.height = 0
        } finally { if (cutout) cutout.visible = cutoutVisible }
      } else flattened = rasterizeEditor(canvas, image.naturalWidth, image.naturalHeight)
      const effected = hasEffects(effects) ? renderScreenshotEffects(flattened, effects, effectRegion) : flattened
      const output = applyRedactions(effected, redactionZones, privacySafe)
      if (effected !== flattened) effected.width = effected.height = 0
      flattened.width = flattened.height = 0
      const finalImage = beautified ? renderBeautified(output, beautify, backgroundImage) : output
      const blob = await encodeCleanPng(finalImage)
      if (finalImage !== output) finalImage.width = finalImage.height = 0
      output.width = output.height = 0
      const modified = canvas.getObjects().some(object => object.visualKind === 'OCR replacement text')
      downloadBlob(blob, file.name.replace(/\.[^.]+$/, '') + (beautified ? '-beautified.png' : transparent && mask ? '-transparent.png' : privacySafe ? '-privacy-clean.png' : modified ? '-modified-screenshot.png' : '-edited.png'))
    } catch (cause) { setError(cause.message) }
    finally { if (base) { base.visible = wasVisible; canvas.requestRenderAll() } setBusy(false) }
  }
  return <div ref={workspaceRef} onPointerDownCapture={() => { workspaceFocused.current = true }} onFocusCapture={() => { workspaceFocused.current = true }} onPaste={paste} className="min-w-0 space-y-4 overflow-x-clip pb-20 lg:pb-0" aria-label="Screenshot editor workspace">
    <nav aria-label="Screenshot editor actions" className="studio-card flex flex-wrap items-center gap-2 p-3">
      <button type="button" className="studio-button inline-flex min-h-11 items-center gap-2" onClick={capture} disabled={busy}><Camera size={17} aria-hidden="true" />New screenshot</button>
      <label className="studio-input inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm"><ImagePlus size={17} aria-hidden="true" />{file ? 'Replace image' : 'Import image'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" className="sr-only" onChange={event => { void importFile(event.target.files?.[0]); event.target.value = '' }} /></label>
      <button type="button" className="studio-input inline-flex min-h-11 items-center gap-2 text-sm" onClick={() => setLeftOpen(!leftOpen)} aria-expanded={leftOpen}><PanelLeftClose size={17} aria-hidden="true" />Tools</button>
      <button type="button" className="studio-input inline-flex min-h-11 items-center gap-2 text-sm" onClick={() => setRightOpen(!rightOpen)} aria-expanded={rightOpen}><PanelRightClose size={17} aria-hidden="true" />Properties</button>
      <button type="button" className="studio-input min-h-11 text-sm" onClick={() => setShortcutsOpen(true)} title="Search keyboard shortcuts">Shortcuts</button>
      {layers.some(layer => layer.object.visualKind === 'OCR replacement text') && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-100">Modified screenshot</span>}
      {file && dirty && <span role="status" className="text-xs text-amber-700 dark:text-amber-300">Unsaved edits · save a project to keep them</span>}
      {file && <button type="button" className="studio-input ml-auto inline-flex min-h-11 items-center gap-2 text-sm" onClick={() => downloadEdited()} disabled={busy}><Download size={17} aria-hidden="true" />{privacySafe ? 'Download privacy-clean PNG' : 'Download edited PNG'}</button>}
    </nav>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,15rem)]">
      {leftOpen && <div className="order-2 min-w-0 space-y-3 lg:order-none"><nav aria-label="Editor tools" className="studio-card sticky bottom-0 z-30 flex gap-2 overflow-x-auto p-2 shadow-lg lg:static lg:flex-col lg:p-3 lg:shadow-none">{tabs.map(item => <button key={item.name} type="button" aria-current={tab === item.name ? 'page' : undefined} onClick={() => { setTab(item.name); setMobilePanelOpen(true); setRedactionDrawing(false); setMaskPainting(false); setSampleTarget('') }} className={`min-h-11 shrink-0 rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors ${tab === item.name ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>{item.name}</button>)}</nav>{file && tab === 'OCR' && <ScreenshotOcrPanel language={ocrLanguage} onLanguage={value => { setOcrLanguage(value); setOcrLines([]); setSelectedOcrId(null); setOcrEdit(null); setOcrProgress('') }} onRecognize={recognizeScreenshot} busy={ocrBusy} progress={ocrProgress} lines={ocrLines} selectedId={selectedOcrId} onSelect={selectOcrLine} onCorrect={correctOcrLine} onCopySelected={() => copyOcrText(true)} onCopyAll={() => copyOcrText(false)} />}</div>}
      <div className="studio-card order-1 flex min-w-0 flex-col gap-4 p-2 sm:p-4 lg:order-none">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-lg font-semibold">{active.name}</h2><p className="text-sm text-slate-500 dark:text-slate-300">{active.description}</p></div>{file && <span className="text-xs text-slate-500">{image.naturalWidth} × {image.naturalHeight}px</span>}</div>
        <button type="button" className="studio-input min-h-11 w-full text-sm lg:hidden" aria-expanded={mobilePanelOpen} onClick={() => setMobilePanelOpen(value => !value)}>{mobilePanelOpen ? 'Hide editing settings' : 'Show editing settings'}</button>
        <div className={`${mobilePanelOpen ? 'block' : 'hidden'} order-3 max-h-[45vh] min-w-0 space-y-4 overflow-y-auto lg:order-none lg:max-h-none lg:overflow-visible lg:block`}>
        {active.path && <Link to={active.path} className="studio-button inline-flex">Open {active.name} tool</Link>}
        {file && tab === 'Adjust' && <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <label className="text-sm">Crop ratio<select className="studio-input ml-2" value={adjust.ratio} onChange={e => setAdjust({ ...adjust, ratio: e.target.value })}><option value="">None</option>{Object.keys(cropRatios).map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm">Crop shape<select className="studio-input ml-2" value={adjust.shape} onChange={e => setAdjust({ ...adjust, shape: e.target.value })}>{['Rectangle', 'Rounded', 'Circle', 'Heart', 'Hexagon'].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm">Width<input className="studio-input ml-2 w-24" type="number" min="1" value={adjust.width} onChange={e => changeDimension('width', e.target.value)} /></label>
          <label className="text-sm">Height<input className="studio-input ml-2 w-24" type="number" min="1" value={adjust.height} onChange={e => changeDimension('height', e.target.value)} /></label>
          <label className="text-sm"><input type="checkbox" checked={adjust.locked} onChange={e => setAdjust({ ...adjust, locked: e.target.checked })} /> Lock ratio</label>
          <label className="text-sm">Rotate degrees<input className="studio-input ml-2 w-24" type="number" step=".1" value={adjust.rotation} onChange={e => setAdjust({ ...adjust, rotation: e.target.value })} /></label>
          <label className="text-sm"><input type="checkbox" checked={adjust.flipX} onChange={e => setAdjust({ ...adjust, flipX: e.target.checked })} /> Flip horizontally</label>
          <label className="text-sm"><input type="checkbox" checked={adjust.flipY} onChange={e => setAdjust({ ...adjust, flipY: e.target.checked })} /> Flip vertically</label>
          <button type="button" className="studio-button" onClick={applyAdjust} disabled={busy}>Apply adjustments</button>
          <button type="button" className="studio-input" onClick={() => { if (original) void importFile(original, true); setAdjust({ ratio: '', shape: 'Rectangle', width: '', height: '', locked: false, rotation: '0', flipX: false, flipY: false }) }}>Reset to original</button>
          {adjustPreview && <div className="basis-full"><p className="mb-2 text-xs text-slate-500">Live adjustment preview</p><img src={adjustPreview} alt="Preview of crop and rotation settings" className="max-h-56 max-w-full rounded-lg border border-slate-300 object-contain dark:border-slate-600" /></div>}
        </div>}
        {file && tab === 'Draw' && <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <label className="text-sm">Tool<select className="studio-input ml-2" value={annotation.tool} onChange={e => setAnnotation({ ...annotation, tool: e.target.value })}>{['Select', 'Pen', 'Pencil', 'Highlighter', 'Marker', 'Line', 'Arrow', 'Double arrow', 'Dashed line', 'Dotted line'].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm">Color<input className="ml-2" type="color" value={annotation.color} onChange={e => setAnnotation({ ...annotation, color: e.target.value })} /></label>
          <label className="text-sm">Stroke width<input className="studio-input ml-2 w-20" type="number" min="1" max="60" value={annotation.width} onChange={e => setAnnotation({ ...annotation, width: Number(e.target.value) })} /></label>
          <label className="text-sm">Opacity<input className="ml-2" type="range" min="10" max="100" value={annotation.opacity} onChange={e => setAnnotation({ ...annotation, opacity: Number(e.target.value) })} /></label>
        </div>}
        {file && tab === 'Shapes' && <section aria-label="Visual elements" className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex flex-wrap gap-2">{['Rectangle', 'Rounded rectangle', 'Circle', 'Ellipse', 'Triangle', 'Polygon', 'Speech bubble', 'Callout box', 'Label', 'Checkmark', 'Cross', 'Warning', 'Emoji', 'Sticker'].map(kind => <button key={kind} type="button" className="studio-input text-sm" onClick={() => addElement(kind)}>Add {kind.toLowerCase()}</button>)}</div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">Fill <input type="color" value={elementStyle.fill} onChange={e => changeElementStyle('fill', e.target.value)} /></label>
            <label className="text-sm">Border <input type="color" value={elementStyle.border} onChange={e => changeElementStyle('border', e.target.value)} /></label>
            <label className="text-sm">Border width <input type="number" min="0" max="30" className="studio-input w-16" value={elementStyle.borderWidth} onChange={e => changeElementStyle('borderWidth', Number(e.target.value))} /></label>
            <label className="text-sm">Opacity <input type="range" min="10" max="100" value={elementStyle.opacity} onChange={e => changeElementStyle('opacity', Number(e.target.value))} /></label>
            <label className="text-sm"><input type="checkbox" checked={elementStyle.shadow} onChange={e => changeElementStyle('shadow', e.target.checked)} /> Shadow</label>
            <label className="text-sm">Label text <input className="studio-input w-28" value={elementStyle.text} maxLength="80" onChange={e => changeElementStyle('text', e.target.value)} /></label>
            <label className="text-sm">Emoji or sticker <input className="studio-input w-20" value={elementStyle.emoji} maxLength="8" onChange={e => changeElementStyle('emoji', e.target.value)} /></label>
          </div>
          <div className="flex flex-wrap gap-2"><button type="button" className="studio-input text-sm" onClick={duplicateElement} disabled={!selected?.visualKind}>Duplicate selected</button>{[['left', 'Align left'], ['center', 'Align center'], ['right', 'Align right'], ['top', 'Align top'], ['middle', 'Align middle'], ['bottom', 'Align bottom'], ['distribute-h', 'Distribute horizontally'], ['distribute-v', 'Distribute vertically']].map(([action, label]) => <button key={action} type="button" className="studio-input text-sm" onClick={() => arrangeElements(action)}>{label}</button>)}</div>
          <p className="text-xs text-slate-500">Select an element to change its style. Drag or use arrow keys to reposition; use canvas handles to resize and rotate.</p>
        </section>}
        {file && tab === 'Text' && <ScreenshotTextPanel style={textStyle} onChange={changeTextStyle} onAdd={addText} onFontUpload={uploadFont} customFonts={customFonts} selectedText={selected instanceof Textbox} />}
        {file && tab === 'Layers' && <ScreenshotLayersPanel canvas={canvasRef.current} layers={layers} selectedIds={selectedIds} onRefresh={onLayersChange} />}
        {file && tab === 'Removal' && <ScreenshotRemovalPanel settings={redaction} onChange={(key, value) => setRedaction(current => ({ ...current, [key]: value }))} drawing={redactionDrawing} onDrawing={value => { setRedactionDrawing(value); setSelecting(false) }} zones={redactionZones} onRemove={id => setRedactionZones(current => current.filter(zone => zone.id !== id))} onClear={() => setRedactionZones([])} preview={redactionPreview} privacySafe={privacySafe} onPrivacySafe={setPrivacySafe} suggestions={sensitiveSuggestions} onAddSuggestion={addSensitiveSuggestion} onScan={() => { if (!ocrLines.length) void recognizeScreenshot(); else setOcrProgress(`Found ${sensitiveSuggestions.length} sensitive text suggestions`) }} scanning={ocrBusy} />}
        {file && tab === 'Effects' && <ScreenshotEffectsPanel settings={effects} onChange={setEffects} region={effectRegion} selecting={effectSelecting} onSelect={() => { setEffectSelecting(value => !value); setSelecting(false); setRegion(null) }} onClearRegion={() => setEffectRegion(null)} onReset={() => { setEffects(effectDefaults); setEffectRegion(null); setEffectSelecting(false) }} preview={effectPreview} />}
        {file && tab === 'Beautify' && <ScreenshotBeautifierPanel settings={beautify} onChange={setBeautify} preview={beautifyPreview} onDownload={() => downloadEdited(false, true)} onBackground={chooseBeautifyBackground} backgroundName={backgroundName} saved={savedPresets} onSave={saveBeautifyPreset} onDelete={deleteBeautifyPreset} busy={busy} />}
        {tab === 'History' && <ScreenshotHistoryPanel entries={history.entries} index={history.index} onJump={jumpHistory} onUndo={() => jumpHistory(historyRef.current.index - 1)} onRedo={() => jumpHistory(historyRef.current.index + 1)} onReset={() => { if (original) void importFile(original, true); setEffects(effectDefaults); setRedactionZones([]); setBeautify(beautifyDefaults); setMask(null); setMaskHistory([]) }} autosave={autosave} onAutosave={setAutosave} onSave={saveCurrentProject} onDownloadProject={downloadProject} onOpenProject={openProject} projects={projects} onLoad={openProject} onDelete={removeProject} onClear={removeAllProjects} busy={busy} />}
        {file && tab === 'Export' && <ScreenshotExportPanel settings={exportSettings} onChange={changeExportSettings} onPrepare={prepareExport} onDownload={downloadPrepared} onCopy={copyPrepared} onShare={sharePrepared} preview={exportPreview} estimate={exportEstimate} actual={exportActual} progress={exportProgress} busy={busy} canRegion={!!region?.width} />}
        {file && tab === 'Assistant' && <ScreenshotAssistantPanel suggestions={assistantSuggestions} selectedId={assistantSelected} onSelect={setAssistantSelected} onAnalyze={() => analyzeAssistant()} onApply={applyAssistantSuggestion} onReject={rejectAssistantSuggestion} onUndo={undoAssistantSuggestion} canUndo={assistantUndo.current.length > 0} preview={assistantPreview} busy={assistantBusy} ocrLines={ocrLines} onOcr={recognizeScreenshot} ocrBusy={ocrBusy} onTranslate={translateAssistant} translation={translation} translationProgress={translationProgress} />}
        {file && tab === 'OCR' && ocrEdit && <ScreenshotOcrEditPanel edit={ocrEdit} onChange={(key, value) => setOcrEdit(current => ({ ...current, [key]: value }))} onCover={coverOcrRegion} onAddText={addOcrReplacement} sampling={sampleTarget} onSample={setSampleTarget} originalUrl={url} editedUrl={editedPreview} dimensions={{ width: image.naturalWidth, height: image.naturalHeight }} onRefresh={() => setPreviewVersion(value => value + 1)} />}
        {file && tab === 'AI' && <ScreenshotAiPanel mask={mask} busy={aiBusy} progress={aiProgress} onProcess={processAi} onCancel={cancelAi} onManual={() => { setMaskHistory(current => mask ? [...current, mask].slice(-10) : current); setMask(createManualMask(image.naturalWidth, image.naturalHeight)); setMaskPainting(false) }} onUndo={undoMask} canUndo={maskHistory.length > 0} onReset={resetAi} painting={maskPainting} onPainting={value => { setMaskPainting(value); setSelecting(false) }} brush={maskBrush} onBrush={setMaskBrush} brushSize={maskBrushSize} onBrushSize={setMaskBrushSize} softness={maskOptions.softness} threshold={maskOptions.threshold} onSoftness={value => setMaskOptions(current => ({ ...current, softness: value }))} onThreshold={value => setMaskOptions(current => ({ ...current, threshold: value }))} onTransparent={() => downloadEdited(true)} onCleanup={() => { setTab('Removal'); setRedaction(current => ({ ...current, mode: 'Solid' })); setRedactionDrawing(true); setMaskPainting(false) }} preview={aiPreview} originalUrl={url} dimensions={{ width: image.naturalWidth, height: image.naturalHeight }} />}
        </div>
        <div className="order-2 flex min-h-72 min-w-0 items-center justify-center overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#e2e8f0_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-2 sm:p-4 lg:order-none dark:bg-[repeating-conic-gradient(#334155_0%_25%,#0f172a_0%_50%)]"
          onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void importFile(event.dataTransfer.files?.[0]) }}>
          {file ? <ScreenshotCanvas image={image} onReady={onCanvasReady} onSelection={onSelection} onLayersChange={onLayersChange} onCanvasChange={onCanvasChange} cropMode={selecting || effectSelecting} onCropRegion={onCropRegion} panMode={panMode} onPanMode={setPanMode} annotation={tab === 'Draw' ? annotation : { ...annotation, tool: 'Select' }} redactionEnabled={tab === 'Removal' && redactionDrawing} redactionShape={redaction.shape} redactionZones={redactionZones} onRedactionRegion={addRedactionRegion} ocrLines={tab === 'OCR' ? ocrLines : []} selectedOcrId={selectedOcrId} onSelectOcr={selectOcrLine} sampleColorEnabled={tab === 'OCR' && !!sampleTarget} onSampleColor={sampleOcrColor} maskPainting={tab === 'AI' && maskPainting} maskBrushSize={maskBrushSize} onMaskStroke={paintMask} /> : <div className="text-center text-sm text-slate-600 dark:text-slate-300"><ImagePlus className="mx-auto mb-3" aria-hidden="true" /><p>Import, drop, or paste an image, or capture your screen with permission.</p></div>}
        </div>
        {file && <div className="order-4 flex flex-wrap gap-2 lg:order-none"><button type="button" className="studio-input inline-flex min-h-11 items-center gap-2 text-sm" onClick={() => { setSelecting(!selecting); setRedactionDrawing(false); setRegion(null) }}><Crop size={16} aria-hidden="true" />{selecting ? 'Cancel region' : 'Select region'}</button>{region?.width > 0 && region?.height > 0 && <button type="button" className="studio-button" onClick={applyCrop} disabled={busy}>Crop to region</button>}<button type="button" className="studio-input inline-flex min-h-11 items-center gap-2 text-sm" onClick={() => { setSelecting(false); setRegion(null) }}><RotateCcw size={16} aria-hidden="true" />Clear selection</button></div>}
      </div>
      {rightOpen && <aside aria-label="Image properties" className="studio-card order-3 min-w-0 space-y-4 p-4 lg:order-none"><h2 className="font-display text-lg font-semibold">Properties</h2>{file ? <dl className="space-y-3 break-all text-sm"><div><dt className="text-slate-500">Name</dt><dd>{file.name}</dd></div><div><dt className="text-slate-500">Dimensions</dt><dd>{image.naturalWidth} × {image.naturalHeight} pixels</dd></div><div><dt className="text-slate-500">Format</dt><dd>{file.type || 'Unknown'}</dd></div><div><dt className="text-slate-500">Size</dt><dd>{formatBytes(file.size)}</dd></div></dl> : <p className="text-sm text-slate-500">Image details appear after import.</p>}{selected && <p className="text-sm">Selected object · drag to move, use handles to resize or rotate, arrow keys to nudge, Delete to remove.</p>}<p className="text-xs text-slate-500">Capture is requested only when you choose New screenshot. The browser lets you choose a screen, window, or tab.</p></aside>}
    </div>
    {busy && <p role="status" className="text-sm">Preparing screenshot…</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    {!navigator.mediaDevices?.getDisplayMedia && <p className="text-xs text-slate-500">Screen capture is unavailable in this browser. Import an image or paste one from the clipboard instead.</p>}
    {shortcutsOpen && <ScreenshotShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
  </div>
}
