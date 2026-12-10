import { useSyncExternalStore } from 'react'

let current = null
const listeners = new Set()
const notify = () => listeners.forEach(listener => listener())

export function getWorkspaceImage() { return current }
export function subscribeWorkspaceImage(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function useWorkspaceImage() { return useSyncExternalStore(subscribeWorkspaceImage, getWorkspaceImage) }
export function setWorkspaceImage(file, width, height, url) {
  if (current?.url) URL.revokeObjectURL(current.url)
  current = { file, width, height, url }
  notify()
}
export function clearWorkspaceImage() {
  if (current?.url) URL.revokeObjectURL(current.url)
  current = null
  notify()
}
