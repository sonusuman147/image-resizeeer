import { loadImage } from './resizeImage.js'

export async function captureScreen() {
  if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('Screen capture is unavailable in this browser. Import an image instead.')
  let stream
  let video
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
    video = document.createElement('video')
    video.srcObject = stream
    video.muted = true
    await video.play()
    if (!video.videoWidth || !video.videoHeight) throw new Error('The selected screen did not provide an image.')
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    canvas.width = canvas.height = 0
    if (!blob) throw new Error('Could not encode the captured frame.')
    return new File([blob], 'screenshot.png', { type: 'image/png' })
  } catch (error) {
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') throw new Error('Screen sharing was cancelled or denied.')
    throw error
  } finally {
    stream?.getTracks().forEach(track => track.stop())
    if (video) { video.pause(); video.srcObject = null }
  }
}

export async function cropScreenshot(file, region) {
  const { img, url } = await loadImage(file)
  try {
    const x = Math.round(region.x * img.naturalWidth)
    const y = Math.round(region.y * img.naturalHeight)
    const width = Math.round(region.width * img.naturalWidth)
    const height = Math.round(region.height * img.naturalHeight)
    if (width < 1 || height < 1) throw new Error('Drag a larger region to crop.')
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(img, x, y, width, height, 0, 0, width, height)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    canvas.width = canvas.height = 0
    if (!blob) throw new Error('Could not crop the screenshot.')
    return new File([blob], 'screenshot-region.png', { type: 'image/png' })
  } finally { URL.revokeObjectURL(url) }
}
