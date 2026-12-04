import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'

// Bundle the real API module; only the Supabase session and the Vite env are replaced.
const result = await build({
  entryPoints: [fileURLToPath(new URL('./avatar.api.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  define: { 'import.meta.env.VITE_API_URL': '"/api"' },
  plugins: [{ name: 'supabase-stub', setup(b) {
    b.onResolve({ filter: /shared\/config\/supabase$/ }, (a) => ({ path: a.path, namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const supabase = { auth: { getSession: async () => ({ data: { session: globalThis.session } }) } }' }))
  } }],
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)
const { validateAvatarFile, fetchAvatarUrl, uploadAvatar, removeAvatar, AVATAR_MAX_BYTES } = mod.exports

/** Replace fetch with a recorder that answers with a canned response. */
function fakeFetch(status, json) {
  const calls = []
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return { ok: status < 400, status, json: async () => json } }
  return calls
}

test('files that are not JPG, PNG or WebP, are empty, or exceed 2 MB are rejected with a clear message', () => {
  assert.equal(validateAvatarFile({ type: 'image/jpeg', size: 1000 }), null)
  assert.equal(validateAvatarFile({ type: 'image/png', size: AVATAR_MAX_BYTES }), null)
  assert.equal(validateAvatarFile({ type: 'image/webp', size: 1 }), null)
  assert.match(validateAvatarFile({ type: 'image/gif', size: 1000 }), /JPG, PNG or WebP/)
  assert.match(validateAvatarFile({ type: 'application/pdf', size: 1000 }), /JPG, PNG or WebP/)
  assert.match(validateAvatarFile({ type: 'image/svg+xml', size: 1000 }), /JPG, PNG or WebP/)
  assert.match(validateAvatarFile({ type: '', size: 1000 }), /JPG, PNG or WebP/)
  assert.match(validateAvatarFile({ type: 'image/png', size: 0 }), /empty/)
  assert.match(validateAvatarFile({ type: 'image/png', size: AVATAR_MAX_BYTES + 1 }), /2 MB/)
})

test('upload sends the file as multipart "photo" with the Bearer token and no forced Content-Type', async () => {
  globalThis.session = { access_token: 'tok-123' }
  const calls = fakeFetch(200, { success: true, data: { url: 'https://signed/x.png' } })
  const file = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })
  const url = await uploadAvatar(file)
  assert.equal(url, 'https://signed/x.png')
  assert.equal(calls[0].url, '/api/auth/me/avatar')
  assert.equal(calls[0].init.method, 'PUT')
  assert.equal(calls[0].init.headers.Authorization, 'Bearer tok-123')
  assert.equal('Content-Type' in calls[0].init.headers, false, 'the browser must set the multipart boundary')
  assert.ok(calls[0].init.body instanceof FormData)
  assert.ok(calls[0].init.body.get('photo'))
})

test('fetch returns the signed URL or null, and remove calls DELETE', async () => {
  globalThis.session = { access_token: 't' }
  fakeFetch(200, { success: true, data: { url: null } })
  assert.equal(await fetchAvatarUrl(), null)
  const calls = fakeFetch(200, { success: true, data: { url: null } })
  assert.equal(await removeAvatar(), null)
  assert.equal(calls[0].init.method, 'DELETE')
})

test('server errors surface their message; a missing session sends no Authorization header', async () => {
  globalThis.session = undefined
  const calls = fakeFetch(413, { success: false, error: 'Photos can be at most 2 MB.' })
  await assert.rejects(uploadAvatar(new Blob(['x'], { type: 'image/png' })), /Photos can be at most 2 MB\./)
  assert.deepEqual(calls[0].init.headers, {})
  fakeFetch(500, null)
  await assert.rejects(fetchAvatarUrl(), /Request failed \(500\)/)
})
