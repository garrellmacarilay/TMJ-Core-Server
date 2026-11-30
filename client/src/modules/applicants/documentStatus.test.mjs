import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'

const result = await build({
  entryPoints: [fileURLToPath(new URL('./documentStatus.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'esm',
})
const { summarizeDocumentGroup } = await import(`data:text/javascript,${encodeURIComponent(result.outputFiles[0].text)}`)

const names = ['NBI Clearance', 'Police Clearance']
const doc = (document_name, review_status) => ({ document_name, review_status })

test('group with any rejected document needs action and lists only those documents', () => {
  const { status, rejected } = summarizeDocumentGroup(names, [doc('NBI Clearance', 'Rejected'), doc('Police Clearance', 'Verified'), doc('Resume', 'Rejected')])
  assert.equal(status, 'rejected')
  assert.deepEqual(rejected.map(d => d.document_name), ['NBI Clearance'])
})

test('verified, uploaded, and missing groups are derived from review status', () => {
  assert.equal(summarizeDocumentGroup(names, [doc('NBI Clearance', 'Verified'), doc('Police Clearance', 'Verified')]).status, 'verified')
  assert.equal(summarizeDocumentGroup(names, [doc('NBI Clearance', 'Verified'), doc('Police Clearance', 'Submitted')]).status, 'uploaded')
  assert.equal(summarizeDocumentGroup(names, [doc('Resume', 'Submitted')]).status, 'missing')
  assert.equal(summarizeDocumentGroup(names, []).status, 'missing')
})
