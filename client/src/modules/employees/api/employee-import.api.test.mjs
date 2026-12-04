import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'

// Bundle the real API module; only the Supabase session and the Vite env are replaced.
const result = await build({
  entryPoints: [fileURLToPath(new URL('./employee-import.api.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  define: { 'import.meta.env.VITE_API_URL': '"/api"' },
  plugins: [{ name: 'supabase-stub', setup(b) {
    b.onResolve({ filter: /shared\/config\/supabase$/ }, (a) => ({ path: a.path, namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const supabase = { auth: { getSession: async () => ({ data: { session: globalThis.session } }) } }' }))
  } }],
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)
const { validateImportFile, previewEmployeeImport, commitEmployeeImport, downloadEmployeeImportTemplate, IMPORT_MAX_BYTES } = mod.exports

function fakeFetch(status, json, blob) {
  const calls = []
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return { ok: status < 400, status, json: async () => json, blob: async () => blob } }
  return calls
}
const xlsx = (name = 'staff.xlsx') => new File([new Uint8Array([80, 75, 3, 4])], name)

test('only non-empty .xlsx files up to 5 MB are accepted before upload', () => {
  assert.equal(validateImportFile({ name: 'workers.xlsx', size: 1000 }), null)
  assert.equal(validateImportFile({ name: 'WORKERS.XLSX', size: IMPORT_MAX_BYTES }), null)
  assert.match(validateImportFile({ name: 'workers.xls', size: 1000 }), /\.xlsx/)
  assert.match(validateImportFile({ name: 'workers.csv', size: 1000 }), /\.xlsx/)
  assert.match(validateImportFile({ name: 'workers.xlsx.exe', size: 1000 }), /\.xlsx/)
  assert.match(validateImportFile({ name: 'workers.xlsx', size: 0 }), /empty/)
  assert.match(validateImportFile({ name: 'workers.xlsx', size: IMPORT_MAX_BYTES + 1 }), /5 MB/)
})

test('preview posts the file as multipart "file" with the Bearer token and no forced Content-Type', async () => {
  globalThis.session = { access_token: 'tok-1' }
  const outcome = { ok: true, committed: false, created: 2, updated: 1, unchanged: 0, error_count: 0, errors: [], ignored_columns: [], sha256: 'a'.repeat(64), filename: 'staff.xlsx' }
  const calls = fakeFetch(200, { success: true, data: outcome })
  assert.deepEqual(await previewEmployeeImport(xlsx()), outcome)
  assert.equal(calls[0].url, '/api/employees/import/preview')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.headers.Authorization, 'Bearer tok-1')
  assert.equal('Content-Type' in calls[0].init.headers, false, 'the browser must set the multipart boundary')
  assert.ok(calls[0].init.body.get('file'))
  assert.equal(calls[0].init.body.has('expected_sha256'), false, 'a preview has no checksum yet')
})

test('commit sends the checksum the preview returned, ahead of the file', async () => {
  globalThis.session = { access_token: 't' }
  const calls = fakeFetch(200, { success: true, data: { ok: true, committed: true } })
  await commitEmployeeImport(xlsx(), 'b'.repeat(64))
  assert.equal(calls[0].url, '/api/employees/import/commit')
  assert.equal(calls[0].init.body.get('expected_sha256'), 'b'.repeat(64))
  assert.deepEqual([...calls[0].init.body.keys()], ['expected_sha256', 'file'], 'text fields must precede the file for the upload parser')
})

test('server refusals surface their own message', async () => {
  globalThis.session = { access_token: 't' }
  fakeFetch(403, { success: false, error: 'Access denied. Insufficient permissions.' })
  await assert.rejects(previewEmployeeImport(xlsx()), /Access denied/)
  fakeFetch(409, { success: false, error: 'This file is different from the one that was previewed.' })
  await assert.rejects(commitEmployeeImport(xlsx(), 'c'.repeat(64)), /different from the one that was previewed/)
  globalThis.fetch = async () => ({ ok: false, status: 502, json: async () => { throw new Error('not json') } })
  await assert.rejects(previewEmployeeImport(xlsx()), /Request failed \(502\)/)
})

test('the template download saves the file under its own name and releases the temporary link', async () => {
  globalThis.session = { access_token: 'tok-t' }
  const calls = fakeFetch(200, {}, new Blob(['x']))
  const clicked = []
  const urls = { created: 0, revoked: 0 }
  globalThis.URL.createObjectURL = () => { urls.created += 1; return 'blob:fake' }
  globalThis.URL.revokeObjectURL = () => { urls.revoked += 1 }
  globalThis.document = {
    createElement: () => ({ click() { clicked.push(this.download) }, remove() {} }),
    body: { appendChild() {} },
  }
  await downloadEmployeeImportTemplate()
  assert.equal(calls[0].url, '/api/employees/import/template')
  assert.equal(calls[0].init.headers.Authorization, 'Bearer tok-t')
  assert.deepEqual(clicked, ['tmj-worker-import-template.xlsx'])
  assert.deepEqual(urls, { created: 1, revoked: 1 })

  fakeFetch(403, { success: false, error: 'Access denied. Insufficient permissions.' })
  await assert.rejects(downloadEmployeeImportTemplate(), /Access denied/)
})
