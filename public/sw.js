const CACHE_VERSION = 'crate-static-v1'

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  if (req.headers.has('range')) return // let range requests hit network directly

  const url = new URL(req.url)
  if (!/^https?:$/.test(url.protocol)) return

  // Navigations: network-first so new versions are picked up immediately; cached HTML fallback offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone()
            caches.open(CACHE_VERSION).then(c => c.put('./index.html', copy))
          }
          return res
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    )
    return
  }

  // Static build assets & fonts: cache-first after first load
  const isStaticAsset =
    url.pathname.includes('/assets/') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.webmanifest')

  if (isStaticAsset) {
    event.respondWith(
      caches.match(req).then(cached =>
        cached ||
        fetch(req).then(res => {
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const copy = res.clone()
            caches.open(CACHE_VERSION).then(c => c.put(req, copy))
          }
          return res
        })
      )
    )
  }
})
