/* TMJ Core service worker.
 *
 * PRIVACY RULE: this worker caches ONLY public, same-origin static files (the built JS/CSS under /assets/,
 * the brand images under /images/ and /icons/, and the manifest). It never caches:
 *   - anything under /api/ (worker records, applicants, documents, notifications ...),
 *   - any request carrying an Authorization header (sign-in tokens),
 *   - any cross-origin request (Supabase, Backblaze signed URLs, fonts),
 *   - any non-GET request,
 *   - any response marked Cache-Control: no-store or private,
 *   - the HTML pages themselves (the app is fetched fresh; offline shows /offline.html).
 * For every request it does not cache it does not intervene at all, so the browser handles it normally.
 * Bump VERSION when this file's behaviour changes; older caches are deleted on activation.
 */
const VERSION = 'v1'
const STATIC_CACHE = `tmj-static-${VERSION}`
const OFFLINE_URL = '/offline.html'
const PRECACHE = [OFFLINE_URL, '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/favicon.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('tmj-') && key !== STATIC_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

/** Which public static files may be stored. Anything else is left entirely to the network. */
function staticStrategy(request, url) {
  if (request.method !== 'GET') return null
  if (url.origin !== self.location.origin) return null
  if (request.headers.has('authorization')) return null
  if (url.pathname.startsWith('/api/')) return null
  // Vite fingerprints /assets/* by content hash, so a cached copy can never be stale.
  if (url.pathname.startsWith('/assets/')) return 'cache-first'
  if (url.pathname.startsWith('/images/') || url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') return 'stale-while-revalidate'
  return null
}

function isStorable(response) {
  if (!response || !response.ok || response.type !== 'basic') return false
  return !/no-store|private/i.test(response.headers.get('cache-control') || '')
}

async function store(request, response) {
  if (!isStorable(response)) return
  const cache = await caches.open(STATIC_CACHE)
  await cache.put(request, response)
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)

  // Pages: always the network (fresh, authenticated state). Only when it is unreachable show the offline page.
  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((page) => page || new Response('You are offline.', { status: 503, headers: { 'Content-Type': 'text/plain' } })),
      ),
    )
    return
  }

  const strategy = staticStrategy(request, url)
  if (!strategy) return

  if (strategy === 'cache-first') {
    event.respondWith(
      caches.match(request).then(
        (hit) => hit || fetch(request).then((response) => { event.waitUntil(store(request, response.clone())); return response }),
      ),
    )
    return
  }

  // stale-while-revalidate
  event.respondWith(
    caches.match(request).then((hit) => {
      const refresh = fetch(request).then((response) => { event.waitUntil(store(request, response.clone())); return response })
      if (!hit) return refresh
      refresh.catch(() => undefined) // offline: the cached copy is already being served
      return hit
    }),
  )
})
