import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'

const result = await build({
  entryPoints: [fileURLToPath(new URL('./useSessionTimeout.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
  external: ['react'],
  plugins: [{
    name: 'stub-supabase',
    setup(build) {
      build.onResolve({ filter: /shared\/config\/supabase$/ }, () => ({ path: 'supabase', namespace: 'fixture' }))
      build.onLoad({ filter: /^supabase$/, namespace: 'fixture' }, () => ({ contents: 'export const supabase = {}' }))
    },
  }],
})

const module = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports)
const { idleState, INACTIVITY_LIMIT_MS, WARNING_BEFORE_MS } = module.exports

test('idle state: active, then warning, then expired', () => {
  assert.equal(idleState(0), 'active')
  assert.equal(idleState(INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS - 1), 'active')
  assert.equal(idleState(INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS), 'warning')
  assert.equal(idleState(INACTIVITY_LIMIT_MS - 1), 'warning')
  assert.equal(idleState(INACTIVITY_LIMIT_MS), 'expired')
})

test('waking from sleep far past the limit expires immediately (no fresh warning)', () => {
  assert.equal(idleState(3 * 60 * 60 * 1000), 'expired')
})
