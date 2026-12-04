/* GhostLine service worker. Vite supplies PRECACHE in the generated worker. */
// The legacy worker searches ghostline-shell-* when it restarts. Keep waiting builds separate.
const CACHE_PREFIX = 'ghostline-build-'
const LEGACY_CACHE_PREFIX = 'ghostline-shell-'
const CACHE_NAME = CACHE_PREFIX + PRECACHE.version

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      const requests = PRECACHE.files.map((file) =>
        new Request(new URL(file, self.location.origin), { cache: 'reload' })
      )
      // Failed installs leave the previous worker active. Successful updates wait for its clients to close.
      await cache.addAll(requests)
    })()
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) =>
            name !== CACHE_NAME && (name.startsWith(CACHE_PREFIX) || name.startsWith(LEGACY_CACHE_PREFIX))
          )
          .map((n) => caches.delete(n))
      )
      await self.clients.claim()
    })()
  )
})

async function handleNavigation(request) {
  try {
    return await fetch(request)
  } catch (err) {
    const cache = await caches.open(CACHE_NAME)
    const cached = await cache.match('/index.html', { ignoreVary: true })
    if (cached) return cached
    throw err
  }
}

async function handleAsset(request, pathname) {
  const cache = await caches.open(CACHE_NAME)
  // Static build files are identical for every request, including module loads with an Origin header.
  const cached = await cache.match(request, { ignoreVary: PRECACHE.files.includes(pathname) })
  if (cached) return cached
  const res = await fetch(request)
  if (res.ok && res.type === 'basic') {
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
    event.respondWith(handleAsset(request, url.pathname))
  }
})
