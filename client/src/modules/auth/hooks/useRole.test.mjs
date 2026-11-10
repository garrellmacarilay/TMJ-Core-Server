import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'

const result = await build({
  entryPoints: [fileURLToPath(new URL('./useRole.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
  plugins: [{
    name: 'use-role-fixtures',
    setup(build) {
      build.onResolve({ filter: /^@tanstack\/react-query$/ }, () => ({ path: 'react-query', namespace: 'fixture' }))
      build.onResolve({ filter: /shared\/config\/supabase$/ }, () => ({ path: 'supabase', namespace: 'fixture' }))
      build.onLoad({ filter: /^react-query$/, namespace: 'fixture' }, () => ({
        contents: 'export const useQuery = options => options',
      }))
      build.onLoad({ filter: /^supabase$/, namespace: 'fixture' }, () => ({
        contents: `
          export const supabase = {
            from(table) {
              globalThis.roleCalls.push(['from', table])
              return {
                select(columns) { globalThis.roleCalls.push(['select', columns]); return this },
                eq(column, value) { globalThis.roleCalls.push(['eq', column, value]); return this },
                async single() { globalThis.roleCalls.push(['single']); return globalThis.roleResult },
              }
            },
          }
        `,
      }))
    },
  }],
})

const module = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports)
const { useRole } = module.exports

test('useRole scopes cached role data to the signed-in user', async () => {
  globalThis.roleCalls = []
  globalThis.roleResult = { data: { roles: { name: 'HR Staff' } }, error: null }

  const query = useRole('user-123')

  assert.deepEqual(query.queryKey, ['user-role', 'user-123'])
  assert.equal(query.enabled, true)
  assert.equal(query.staleTime, 10 * 60 * 1000)
  assert.equal(query.retry, 1)
  assert.equal(await query.queryFn(), 'HR Staff')
  assert.deepEqual(globalThis.roleCalls, [
    ['from', 'profiles'],
    ['select', 'role_id, roles(name)'],
    ['eq', 'id', 'user-123'],
    ['single'],
  ])
})

test('useRole disables lookup without a user and returns null on query errors', async () => {
  globalThis.roleCalls = []
  const disabledQuery = useRole(null)
  assert.equal(disabledQuery.enabled, false)
  assert.equal(await disabledQuery.queryFn(), null)
  assert.deepEqual(globalThis.roleCalls, [])

  globalThis.roleResult = { data: null, error: { message: 'denied' } }
  assert.equal(await useRole('user-456').queryFn(), null)
})
