export async function segmentScreenshot(image, onProgress, signal) {
  if (typeof createImageBitmap !== 'function' || typeof WebAssembly === 'undefined') throw new Error('This browser lacks image bitmap or WebAssembly support for local background removal.')
  const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight))
  const options = { resizeWidth: Math.max(1, Math.round(image.naturalWidth * scale)), resizeHeight: Math.max(1, Math.round(image.naturalHeight * scale)), resizeQuality: 'high' }
  if (typeof Worker !== 'undefined') {
    let worker, bitmap
    try {
      bitmap = await createImageBitmap(image, options)
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
      worker = new Worker(new URL(`${import.meta.env.BASE_URL}ai/backgroundWorker.js`, location.origin))
      const result = await new Promise((resolve, reject) => {
        const abort = () => reject(new DOMException('Cancelled', 'AbortError'))
        signal?.addEventListener('abort', abort, { once: true })
        worker.onmessage = ({ data }) => {
          if (data.type === 'progress') onProgress(data.progress)
          else if (data.type === 'result') { signal?.removeEventListener('abort', abort); resolve({ width: data.width, height: data.height, values: data.values }) }
          else if (data.type === 'error') { signal?.removeEventListener('abort', abort); reject(new Error(data.message)) }
        }
        worker.onerror = () => { signal?.removeEventListener('abort', abort); reject(new Error('Background worker failed.')) }
        worker.postMessage({ bitmap, assetBase: new URL(`${import.meta.env.BASE_URL}ai/`, location.origin).href }, [bitmap])
        bitmap = null
      })
      return result
    } catch (cause) {
      if (signal?.aborted || cause.name === 'AbortError') throw cause
      onProgress({ phase: 'Worker unavailable; processing on this device', percent: null })
    } finally { worker?.terminate(); bitmap?.close() }
  }
  const bitmap = await createImageBitmap(image, options)
  try {
    const { segmentPerson } = await import('./backgroundSegmentation.js')
    return await segmentPerson(bitmap, onProgress, signal)
  } finally { bitmap.close() }
}
