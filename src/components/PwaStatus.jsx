import { useEffect, useState } from 'react'
import { Download, RefreshCw, WifiOff, X } from 'lucide-react'
import { registerSW } from 'virtual:pwa-register'

let registered = false
let updateWorker = null

function ensureRegistration() {
  if (registered || !('serviceWorker' in navigator)) return
  registered = true
  updateWorker = registerSW({
    immediate: true,
    onNeedRefresh: () => window.dispatchEvent(new Event('pixelfit-pwa-update')),
    onOfflineReady: () => window.dispatchEvent(new Event('pixelfit-pwa-ready')),
    onRegisteredSW: (_url, registration) => {
      if (!registration) return
      setInterval(() => { if (navigator.onLine) registration.update().catch(() => {}) }, 60 * 60 * 1000)
    },
  })
}

export default function PwaStatus() {
  const [installEvent, setInstallEvent] = useState(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const onInstall = event => { event.preventDefault(); setInstallEvent(event); setDismissed(false) }
    const onInstalled = () => setInstallEvent(null)
    const onUpdate = () => { setUpdateAvailable(true); setDismissed(false) }
    const onReady = () => { setOfflineReady(true); setDismissed(false) }
    const onConnection = () => { setOnline(navigator.onLine); setDismissed(false) }
    window.addEventListener('beforeinstallprompt', onInstall)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('pixelfit-pwa-update', onUpdate)
    window.addEventListener('pixelfit-pwa-ready', onReady)
    window.addEventListener('online', onConnection)
    window.addEventListener('offline', onConnection)
    ensureRegistration()
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstall)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('pixelfit-pwa-update', onUpdate)
      window.removeEventListener('pixelfit-pwa-ready', onReady)
      window.removeEventListener('online', onConnection)
      window.removeEventListener('offline', onConnection)
    }
  }, [])

  async function install() {
    if (!installEvent) return
    await installEvent.prompt()
    setInstallEvent(null)
  }
  if (dismissed) return null
  if (!installEvent && !updateAvailable && !offlineReady && online) return null
  return <div className="border-b border-indigo-200 bg-indigo-50 px-5 py-3 text-sm text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-100" role="status"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 sm:px-3">
    {!online ? <><WifiOff size={18} aria-hidden="true" /><span className="flex-1">You’re offline. Cached tools remain available. Background removal needs its model downloaded once while online.</span><a href="/offline.html" className="font-semibold underline">Offline help</a></>
      : updateAvailable ? <><RefreshCw size={18} aria-hidden="true" /><span className="flex-1">A PixelFit update is ready. Download any work in progress before refreshing.</span><button type="button" onClick={() => updateWorker?.(true)} className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white">Update now</button></>
        : offlineReady && !dismissed ? <><span className="flex-1">PixelFit is ready for offline use. AI background removal needs its model downloaded separately on first use.</span></> : <span className="flex-1">Install PixelFit for quick access.</span>}
    {installEvent && online && <button type="button" onClick={install} className="inline-flex items-center gap-1 rounded-lg border border-indigo-400 px-3 py-1.5 font-semibold"><Download size={15} />Install app</button>}
    <button type="button" onClick={() => { setDismissed(true); setOfflineReady(false); setUpdateAvailable(false) }} aria-label="Dismiss notification" className="rounded-lg p-1 hover:bg-indigo-100 dark:hover:bg-indigo-900"><X size={16} /></button>
  </div></div>
}
