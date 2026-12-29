import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Bundle the real page; only the navigation and the data hooks are replaced.
const result = await build({
  entryPoints: [fileURLToPath(new URL('./Factories.tsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  alias: { '@': fileURLToPath(new URL('../../..', import.meta.url)) },
  plugins: [{ name: 'factories-fixtures', setup(b) {
    b.onResolve({ filter: /useHrRecords$|AppSidebar$/ }, (a) => ({ path: a.path, namespace: 'fixture' }))
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => ({
      contents: a.path.includes('AppSidebar')
        ? 'export default function AppSidebar(props) { globalThis.sidebarProps = props; return null }'
        : 'export const useClientMaster = () => globalThis.clients; export const useManageFactoryDeletion = () => ({ isPending: false, error: null, mutate() {} })',
    }))
  } }],
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)
const Factories = mod.exports.default
const app = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')

const row = (id, company_name, extra = {}) => ({
  id, company_name, manager_name: 'Ana Cruz', address: 'Valenzuela City', contact_person: null, contact_number: null,
  created_at: '2026-01-01T00:00:00Z', active_workers: 0, total_workers: 4,
  deletion_requested_at: null, deletion_reason: null, deletion_requested_by_name: null, ...extra,
})
const pending = { deletion_requested_at: '2026-12-29T02:00:00Z', deletion_reason: 'Contract ended', deletion_requested_by_name: 'Maria Santos' }

function render(rows, state = {}) {
  globalThis.clients = { data: rows && { data: rows, count: rows.length }, isLoading: false, isError: false, refetch() {}, ...state }
  return renderToStaticMarkup(React.createElement(Factories, { user: { id: 'u1' }, onLogout() {}, onNavigate() {} }))
}

test('pending requests come first with who asked, why and when, and can be approved or rejected', () => {
  const html = render([row('a', 'Apsara Furniture'), row('b', 'Seiki', pending)])
  const rows = html.match(/<tbody>([\s\S]*)<\/tbody>/)[1].split('</tr>')
  assert.match(rows[0], /Seiki[\s\S]*Pending deletion[\s\S]*Maria Santos[\s\S]*Dec 29, 2026[\s\S]*Contract ended/)
  assert.match(rows[0], /aria-label="Approve deletion of Seiki"/)
  assert.match(rows[0], /aria-label="Reject deletion of Seiki"/)
  assert.doesNotMatch(rows[0], /aria-label="Delete /)
  assert.match(rows[1], /aria-label="Delete Apsara Furniture"/)
  assert.doesNotMatch(rows[1], /Approve|Reject|Pending deletion/)
})

test('a factory with active workers cannot be deleted, and the page says why', () => {
  const html = render([row('a', 'Seiki', { active_workers: 3 })])
  assert.match(html, /<button[^>]*disabled=""[^>]*aria-label="Delete Seiki"|<button[^>]*aria-label="Delete Seiki"[^>]*disabled=""/)
  assert.match(html, />Has active workers</)
})

test('the page is a labelled, semantic, review-only table inside the HR Manager navigation', () => {
  const html = render([row('a', 'Seiki')])
  assert.equal(globalThis.sidebarProps.role, 'HR Manager')
  assert.equal(globalThis.sidebarProps.activePage, 'Factories')
  assert.match(html, /<h1[^>]*>Factories<\/h1>/)
  assert.match(html, /<input[^>]*type="search"[^>]*aria-label="Search factories"/)
  for (const heading of ['Factory', 'Manager', 'Address', 'Active workers', 'Total workers', 'Status', 'Actions']) {
    assert.match(html, new RegExp(`<th scope="col"[^>]*>(?:<span[^>]*>)?${heading}<`), heading)
  }
  assert.match(html, /<th scope="row"/)
  assert.doesNotMatch(html, />\s*(?:\+ )?(?:Add|Edit)\b/)
})

test('loading, empty and failed states are announced, and a failure can be retried', () => {
  assert.match(render(undefined, { isLoading: true }), /role="status"[^>]*>Loading factories/)
  assert.match(render([]), /role="status"[^>]*>No client factories yet\./)
  const failed = render(undefined, { isError: true, error: new Error('Access denied') })
  assert.match(failed, /role="alert"[\s\S]*Access denied[\s\S]*<button[^>]*>Try again</)
  assert.doesNotMatch(failed, /No client factories/)
})

test('only HR Manager is routed to the factories page', () => {
  assert.match(app, /const Factories = lazy\(\(\) => import\('@\/modules\/employees\/components\/Factories'\)\)/)
  assert.match(app, /case 'Factories':\s+return 'factories'/)
  const gate = app.match(/if \(view === 'factories'\) \{([\s\S]*?)\n    \}/)?.[1] ?? ''
  assert.match(gate, /return role === 'HR Manager'\s*\? <Factories /)
  assert.match(gate, /<AccessDeniedView/)
  assert.doesNotMatch(gate, /Staff|Owner|Employee|Applicant/)
})
