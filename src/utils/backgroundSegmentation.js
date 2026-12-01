export async function segmentPerson(bitmap, onProgress = () => {}, signal) {
  const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision')
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
  onProgress({ phase: 'Loading inference runtime', percent: 0 })
  const assetBase = `${import.meta.env.BASE_URL}ai/`
  const wasm = await FilesetResolver.forVisionTasks(new URL(assetBase, globalThis.location.origin).href.replace(/\/$/, ''))
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
  onProgress({ phase: 'Downloading person segmentation model', percent: 0 })
  const response = await fetch(new URL(`${assetBase}selfie_segmenter.tflite`, globalThis.location.origin), { signal })
  if (!response.ok) throw new Error(`Model download failed (${response.status}). Check your connection and retry.`)
  const length = Number(response.headers.get('content-length')) || 0
  const reader = response.body?.getReader()
  let modelBuffer
  if (reader) {
    const chunks = []; let received = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value); received += value.length
      onProgress({ phase: 'Downloading person segmentation model', percent: length ? Math.min(100, Math.round(received / length * 100)) : null })
    }
    modelBuffer = new Uint8Array(received)
    let offset = 0
    for (const chunk of chunks) { modelBuffer.set(chunk, offset); offset += chunk.length }
  } else modelBuffer = new Uint8Array(await response.arrayBuffer())
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
  onProgress({ phase: 'Initializing on-device model', percent: null })
  const segmenter = await ImageSegmenter.createFromOptions(wasm, { baseOptions: { modelAssetBuffer: modelBuffer, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false })
  try {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
    onProgress({ phase: 'Finding person in image', percent: null })
    const result = segmenter.segment(bitmap)
    const masks = result.confidenceMasks
    if (!masks?.length) throw new Error('The model returned no person mask.')
    const foreground = masks.length > 1 ? masks[1] : masks[0]
    const width = foreground.width, height = foreground.height
    const values = new Float32Array(foreground.getAsFloat32Array())
    result.close()
    return { width, height, values }
  } finally { segmenter.close() }
}
