const CACHE_NAME = 'mercurio-shell-v1'
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/mercurio.svg']

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await cache.addAll(APP_SHELL)
    const response = await fetch('/index.html', { cache: 'no-store' })
    if (!response.ok) throw new Error('No fue posible preparar la aplicación offline.')
    const html = await response.clone().text()
    await cache.put('/index.html', response)
    const assets = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
      .map((match) => match[1])
      .filter((path) => path.startsWith('/assets/') && /\.(?:js|css)$/.test(path))
    if (assets.length) await cache.addAll(assets)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('mercurio-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  const isNavigation = request.mode === 'navigate'
  const isStaticAsset = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/manual/') || url.pathname === '/favicon.ico' || url.pathname === '/mercurio.svg'
  if (!isNavigation && !isStaticAsset) return

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    if (isNavigation) {
      try {
        const response = await fetch(request)
        if (response.ok) await cache.put('/index.html', response.clone())
        return response
      } catch {
        return (await cache.match(request)) || (await cache.match('/index.html')) || Response.error()
      }
    }
    const cached = await cache.match(request)
    if (cached) {
      event.waitUntil(fetch(request).then((response) => response.ok && cache.put(request, response.clone())).catch(() => {}))
      return cached
    }
    const response = await fetch(request)
    if (response.ok) await cache.put(request, response.clone())
    return response
  })())
})
