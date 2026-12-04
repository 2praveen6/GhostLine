/* GhostLine service worker. Same-origin only; no imports. */
const CACHE_PREFIX = 'ghostline-shell-'
let currentCache = null

async function loadManifest() {
  const res = await fetch('/sw-manifest.json', { cache: 'no-store' })
  if (!res.ok) throw new Error('sw-manifest.json unavailable')
  return res.json()
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const manifest = await loadManifest()
        currentCache = CACHE_PREFIX + manifest.version
        const cache = await caches.open(currentCache)
        await cache.addAll(manifest.files)
      } catch (err) {
        // Dev or offline install: skip precaching.
      }
      if (self.skipWaiting) await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      const keep = currentCache
      if (!keep) {
        if (self.clients && self.clients.claim) await self.clients.claim()
        return
      }
      await Promise.all(
        names
          .filter((n) => n.startsWith(CACHE_PREFIX) && n !== keep)
          .map((n) => caches.delete(n))
      )
      if (self.clients && self.clients.claim) await self.clients.claim()
    })()
  )
})

async function activeCacheName() {
  if (currentCache) return currentCache
  const names = await caches.keys()
  const shell = names.filter((n) => n.startsWith(CACHE_PREFIX)).sort()
  currentCache = shell.length ? shell[shell.length - 1] : null
  return currentCache
}

async function handleNavigation(request) {
  try {
    return await fetch(request)
  } catch (err) {
    const name = await activeCacheName()
    const cache = name ? await caches.open(name) : null
    const cached = cache ? await cache.match('/index.html') : undefined
    if (cached) return cached
    throw err
  }
}

async function handleAsset(request) {
  const name = await activeCacheName()
  const cache = name ? await caches.open(name) : null
  const cached = cache ? await cache.match(request) : undefined
  if (cached) return cached
  const res = await fetch(request)
  if (cache && res && res.ok && res.type === 'basic') {
    await cache.put(request, res.clone())
  }
  return res
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request))
  } else {
    event.respondWith(handleAsset(request))
  }
})
