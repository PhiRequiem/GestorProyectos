// PhiProjects service worker — app shell offline support.
// Data lives in Firestore's own IndexedDB cache; this only caches the app itself.
// VERSION and PRECACHE are filled in at build time (vite.config.js → pwaBuild):
// every deploy gets a new cache and the whole app is available offline after install.
const VERSION = '__BUILD_VERSION__'
const PRECACHE = /*__PRECACHE__*/[]
const CACHE = `phiprojects-${VERSION}`
const SHELL = ['/', '/index.html', '/manifest.json', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([...SHELL, ...PRECACHE])))
  // Wait for the page to confirm (update prompt) before taking over
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('phiprojects-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Only our own origin: Firebase/Google APIs manage their own caching
  if (url.origin !== self.location.origin) return

  // SPA navigations: network first (fresh index.html), fall back to cached shell offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('/index.html', copy))
          return res
        })
        .catch(() => caches.match('/index.html'))
    )
    return
  }

  // Hashed build assets are immutable: cache first
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy))
        }
        return res
      }))
    )
    return
  }

  // Anything else: stale-while-revalidate
  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy))
        }
        return res
      }).catch(() => hit)
      return hit || net
    })
  )
})

// Tapping a deadline notification opens (or focuses) the project
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin)
      if (win) {
        win.focus()
        return win.navigate(url)
      }
      return self.clients.openWindow(url)
    })
  )
})
