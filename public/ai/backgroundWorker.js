self.onmessage = async ({ data }) => {
  const { bitmap, assetBase } = data
  let segmenter
  try {
    self.postMessage({ type: 'progress', progress: { phase: 'Loading inference runtime', percent: null } })
    importScripts(`${assetBase}vision_bundle.js`)
    const wasm = await Vision.FilesetResolver.forVisionTasks(assetBase.replace(/\/$/, ''))
    self.postMessage({ type: 'progress', progress: { phase: 'Downloading person segmentation model', percent: 0 } })
    const response = await fetch(`${assetBase}selfie_segmenter.tflite`)
    if (!response.ok) throw new Error(`Model download failed (${response.status}).`)
    const length = Number(response.headers.get('content-length')) || 0
    const reader = response.body?.getReader()
    let model
    if (reader) {
      const chunks = []; let received = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value); received += value.length
        self.postMessage({ type: 'progress', progress: { phase: 'Downloading person segmentation model', percent: length ? Math.min(100, Math.round(received / length * 100)) : null } })
      }
      model = new Uint8Array(received); let offset = 0
      for (const chunk of chunks) { model.set(chunk, offset); offset += chunk.length }
    } else model = new Uint8Array(await response.arrayBuffer())
    self.postMessage({ type: 'progress', progress: { phase: 'Initializing on-device model', percent: null } })
    segmenter = await Vision.ImageSegmenter.createFromOptions(wasm, { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false })
    self.postMessage({ type: 'progress', progress: { phase: 'Finding person in image', percent: null } })
    const result = segmenter.segment(bitmap)
    const masks = result.confidenceMasks
    if (!masks?.length) throw new Error('The model returned no person mask.')
    const foreground = masks.length > 1 ? masks[1] : masks[0]
    const width = foreground.width, height = foreground.height
    const values = new Float32Array(foreground.getAsFloat32Array())
    result.close()
    self.postMessage({ type: 'result', width, height, values }, [values.buffer])
  } catch (cause) {
    self.postMessage({ type: 'error', message: cause instanceof Error ? cause.message : 'Background removal failed.' })
  } finally { segmenter?.close(); bitmap.close() }
}
