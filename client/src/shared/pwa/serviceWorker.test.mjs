import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'

const code = readFileSync(new URL('../../../public/sw.js', import.meta.url), 'utf8')
const ORIGIN = 'https://app.test'

/** A response the browser would report as a same-origin ("basic") one. */
const basic = (body = 'x', init = {}) => {
  const res = new Response(body, init)
  Object.defineProperty(res, 'type', { value: 'basic' })
  // A real clone() keeps the response type; Node's does not, so rebuild it the same way.
  res.clone = () => basic(body, init)
  return res
}

/** Run the real sw.js against fake Cache Storage / fetch, and fire real service-worker events at it. */
function loadWorker({ network = async () => basic('network'), preexisting = {} } = {}) {
  const listeners = {}
  const stores = new Map(Object.entries(preexisting).map(([name, urls]) => [name, new Map(urls.map((u) => [u, basic('old')]))]))
  const log = { fetches: [], skipWaiting: 0, claimed: 0, put: [] }
  // Like the Cache API, a relative string such as '/offline.html' resolves against the worker's origin.
  const keyOf = (req) => new URL(typeof req === 'string' ? req : req.url, ORIGIN).href
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map())
      const store = stores.get(name)
      return {
        async addAll(urls) { for (const u of urls) store.set(new URL(u, ORIGIN).href, basic('precached:' + u)) },
        async put(req, res) { log.put.push(keyOf(req)); store.set(keyOf(req), res) },
      }
    },
    async match(req) { for (const store of stores.values()) if (store.has(keyOf(req))) return store.get(keyOf(req)).clone(); return undefined },
    async keys() { return [...stores.keys()] },
    async delete(name) { return stores.delete(name) },
  }
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, handler) => { listeners[type] = handler },
    skipWaiting: () => { log.skipWaiting++ },
    clients: { claim: async () => { log.claimed++ } },
  }
  const fetchFake = async (req) => { log.fetches.push(keyOf(req)); return network(req) }
  vm.runInNewContext(code, { self, caches, fetch: fetchFake, URL, Response, Promise, console })

  const lifecycle = async (type) => { const waits = []; listeners[type]({ waitUntil: (p) => waits.push(p) }); await Promise.all(waits) }
  /** Fire a fetch event; resolves to the response the worker supplied, or null if it did not intervene. */
  const fire = async (url, { method = 'GET', mode = 'cors', headers = {} } = {}) => {
    const request = { url, method, mode, headers: new Headers(headers) }
    let responded = null
    const waits = []
    listeners.fetch({ request, respondWith: (p) => { responded = p }, waitUntil: (p) => waits.push(p) })
    const response = responded ? await responded : null
    await Promise.all(waits)
    return response
  }
  return { stores, log, lifecycle, fire }
}

test('install precaches the offline page, icons and manifest, then activates immediately', async () => {
  const w = loadWorker()
  await w.lifecycle('install')
  const cached = [...w.stores.get('tmj-static-v1').keys()].map((u) => new URL(u).pathname).sort()
  assert.deepEqual(cached, ['/icons/favicon.png', '/icons/icon-192.png', '/icons/icon-512.png', '/manifest.webmanifest', '/offline.html'])
  assert.equal(w.log.skipWaiting, 1)
})

test('activate removes older TMJ caches only and takes control', async () => {
  const w = loadWorker({ preexisting: { 'tmj-static-v0': ['https://app.test/a'], 'tmj-static-v1': [], 'someone-elses-cache': ['https://app.test/b'] } })
  await w.lifecycle('activate')
  assert.deepEqual([...w.stores.keys()].sort(), ['someone-elses-cache', 'tmj-static-v1'])
  assert.equal(w.log.claimed, 1)
})

test('sensitive traffic is never intercepted or stored: API, Supabase, Backblaze, tokens, non-GET', async () => {
  const w = loadWorker()
  await w.lifecycle('install')
  const untouched = [
    ['/api/employees', {}],
    ['/api/worker/dashboard', {}],
    ['/api/applicants/me/documents', {}],
    ['/api/auth/me/avatar', {}],
    ['https://uglqkrgqtjmkrmqvzfez.supabase.co/rest/v1/profiles?select=*', {}],
    ['https://uglqkrgqtjmkrmqvzfez.supabase.co/auth/v1/token?grant_type=password', {}],
    ['https://s3.us-east-005.backblazeb2.com/TMJCore/avatars/x/photo/y.png?X-Amz-Signature=abc', {}],
    ['https://fonts.googleapis.com/css2?family=Inter', {}],
    ['/assets/index-abc123.js', { headers: { Authorization: 'Bearer secret-token' } }], // even a static path, if it carries a token
    ['/assets/index-abc123.js', { method: 'POST' }],
    ['/images/logo.png', { method: 'DELETE' }],
    ['/some/other/path', {}],
  ]
  for (const [path, init] of untouched) {
    const url = path.startsWith('http') ? path : ORIGIN + path
    assert.equal(await w.fire(url, init), null, `${init.method ?? 'GET'} ${path} must not be handled by the service worker`)
  }
  assert.deepEqual(w.log.put, [], 'nothing was written to the cache')
  assert.deepEqual(w.log.fetches, [], 'the worker made no network requests of its own for them')
})

test('hashed build assets are served cache-first: one network fetch, then from the cache', async () => {
  const w = loadWorker({ network: async () => basic('console.log(1)', { headers: { 'cache-control': 'public, max-age=31536000, immutable' } }) })
  await w.lifecycle('install')
  const first = await w.fire(ORIGIN + '/assets/index-abc123.js')
  assert.equal(await first.text(), 'console.log(1)')
  const second = await w.fire(ORIGIN + '/assets/index-abc123.js')
  assert.equal(await second.text(), 'console.log(1)')
  assert.equal(w.log.fetches.filter((u) => u.endsWith('index-abc123.js')).length, 1, 'the second load came from the cache')
})

test('brand images are stale-while-revalidate: cached copy served at once, cache refreshed from the network', async () => {
  let version = 1
  const w = loadWorker({ network: async () => basic('logo-v' + version) })
  await w.lifecycle('install')
  assert.equal(await (await w.fire(ORIGIN + '/images/owner-portal/logo.png')).text(), 'logo-v1') // miss: network
  version = 2
  assert.equal(await (await w.fire(ORIGIN + '/images/owner-portal/logo.png')).text(), 'logo-v1') // hit: stale copy now
  assert.equal(await (await w.fire(ORIGIN + '/images/owner-portal/logo.png')).text(), 'logo-v2') // refreshed by the previous visit
})

test('responses that must not be kept are not kept: no-store, private, errors, non-basic', async () => {
  const bad = [
    ['/assets/a.js', () => basic('x', { headers: { 'cache-control': 'no-store' } })],
    ['/assets/b.js', () => basic('x', { headers: { 'cache-control': 'private, max-age=60' } })],
    ['/assets/c.js', () => basic('missing', { status: 404 })],
    ['/assets/d.js', () => basic('boom', { status: 500 })],
    ['/images/e.png', () => new Response('opaque-ish')], // type "default", not "basic"
  ]
  for (const [path, make] of bad) {
    const w = loadWorker({ network: async () => make() })
    await w.lifecycle('install')
    await w.fire(ORIGIN + path)
    assert.deepEqual(w.log.put, [], `${path} must not be cached`)
  }
})

test('pages always go to the network (never cached); when offline the offline page is shown', async () => {
  const online = loadWorker({ network: async () => basic('<html>live app</html>') })
  await online.lifecycle('install')
  assert.equal(await (await online.fire(ORIGIN + '/', { mode: 'navigate' })).text(), '<html>live app</html>')
  assert.ok(![...online.stores.get('tmj-static-v1').keys()].includes(ORIGIN + '/'), 'the HTML page was not stored')

  const offline = loadWorker({ network: async () => { throw new TypeError('Failed to fetch') } })
  await offline.lifecycle('install')
  const page = await offline.fire(ORIGIN + '/', { mode: 'navigate' })
  assert.equal(await page.text(), 'precached:/offline.html')

  const unprimed = loadWorker({ network: async () => { throw new TypeError('Failed to fetch') } }) // never installed
  const fallback = await unprimed.fire(ORIGIN + '/dashboard', { mode: 'navigate' })
  assert.equal(fallback.status, 503)
})

test('the worker file states and enforces the privacy rule', () => {
  assert.match(code, /PRIVACY RULE/)
  assert.match(code, /url\.pathname\.startsWith\('\/api\/'\)/)
  assert.match(code, /request\.headers\.has\('authorization'\)/)
  assert.match(code, /url\.origin !== self\.location\.origin/)
  assert.match(code, /no-store\|private/)
})
