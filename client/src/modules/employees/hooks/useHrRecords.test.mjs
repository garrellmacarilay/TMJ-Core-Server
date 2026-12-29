import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Bundle the real hooks with the real query library; only the network layer is replaced.
const result = await build({
  entryPoints: [fileURLToPath(new URL('./useHrRecords.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  plugins: [{ name: 'api-fixture', setup(b) {
    b.onResolve({ filter: /hr\.api$/ }, (a) => ({ path: a.path, namespace: 'fixture' }))
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
      contents: `module.exports = { manageFactoryDeletion: (...args) => globalThis.manageFactoryDeletion(...args),
        createHrRecord: async () => ({}), updateHrRecord: async () => ({}), archiveHrRecord: async () => ({}) }`,
    }))
  } }],
})
const require = createRequire(import.meta.url)
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports)
const hooks = mod.exports
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query')

function renderHook(client, useHook) {
  let value
  const Probe = () => { value = useHook(); return null }
  renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)))
  return value
}

test('the pending count is taken from the same cached list the Factories page loads', () => {
  const client = new QueryClient()
  client.setQueryData([...hooks.HR_CLIENT_MASTER_QUERY_KEY, {}], {
    data: [{ id: 'a', deletion_requested_at: '2026-12-29T00:00:00Z' }, { id: 'b', deletion_requested_at: null }], count: 2,
  })
  assert.equal(renderHook(client, () => hooks.usePendingFactoryDeletionCount(true)).data, 1)
  assert.equal(renderHook(client, () => hooks.useClientMaster()).data.data.length, 2)
})

test('a deletion action refreshes the factory lists on success and on failure', async () => {
  for (const outcome of ['resolve', 'reject']) {
    const client = new QueryClient()
    const refreshed = []
    client.invalidateQueries = async ({ queryKey }) => { refreshed.push(queryKey[0]) }
    let sent
    globalThis.manageFactoryDeletion = (...args) => { sent = args; return Promise[outcome](new Error('Already decided')) }
    const { mutateAsync } = renderHook(client, () => hooks.useManageFactoryDeletion())
    await mutateAsync({ id: 'c1', action: 'request', reason: 'Closed' }).catch(() => {})
    assert.deepEqual(sent, ['c1', 'request', 'Closed'])
    assert.deepEqual(refreshed.sort(), [hooks.HR_CLIENT_MASTER_QUERY_KEY[0], hooks.HR_REFERENCE_QUERY_KEY[0]].sort(), outcome)
  }
})

test('moving, adding or archiving a worker refreshes the active-worker counts that block deletion', async () => {
  for (const [hook, input] of [['useCreateHrRecord', {}], ['useUpdateHrRecord', { id: 'e1', payload: {} }], ['useArchiveHrRecord', { id: 'e1', reason: 'Left' }]]) {
    const client = new QueryClient()
    const refreshed = []
    client.invalidateQueries = async ({ queryKey }) => { refreshed.push(queryKey[0]) }
    await renderHook(client, () => hooks[hook]()).mutateAsync(input)
    assert.ok(refreshed.includes(hooks.HR_CLIENT_MASTER_QUERY_KEY[0]), hook)
  }
})
