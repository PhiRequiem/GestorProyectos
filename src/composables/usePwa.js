import { ref } from 'vue'

// Module-level singletons: one service worker, one connection state.
const online = ref(navigator.onLine)
const updateReady = ref(false)
const canInstall = ref(false)
const installed = ref(
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
)

let waitingWorker = null
let deferredPrompt = null
let started = false

function start() {
  if (started) return
  started = true

  window.addEventListener('online', () => { online.value = true })
  window.addEventListener('offline', () => { online.value = false })

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e
    canInstall.value = true
  })
  window.addEventListener('appinstalled', () => {
    installed.value = true
    canInstall.value = false
    deferredPrompt = null
  })

  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js')
      const track = (worker) => {
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            waitingWorker = worker
            updateReady.value = true
          }
        })
      }
      if (reg.waiting && navigator.serviceWorker.controller) {
        waitingWorker = reg.waiting
        updateReady.value = true
      }
      reg.addEventListener('updatefound', () => track(reg.installing))
      // Check for new versions when the app comes back to the foreground
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {})
      })
    } catch {
      /* SW is an enhancement; ignore failures */
    }
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })

  let reloading = false
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (reloading) return
    reloading = true
    window.location.reload()
  })
}

export function usePwa() {
  start()

  function applyUpdate() {
    if (waitingWorker) waitingWorker.postMessage('SKIP_WAITING')
    else window.location.reload()
  }

  async function install() {
    if (!deferredPrompt) return false
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    deferredPrompt = null
    canInstall.value = false
    return outcome === 'accepted'
  }

  return { online, updateReady, canInstall, installed, applyUpdate, install }
}
