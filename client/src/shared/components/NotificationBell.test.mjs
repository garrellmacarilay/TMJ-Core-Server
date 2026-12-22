import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const srcRoot = fileURLToPath(new URL('..', import.meta.url).href.replace(/shared\/$/, ''))

// Bundle the real bell; only the data hook and the popover are replaced.
const result = await build({
  entryPoints: [fileURLToPath(new URL('./NotificationBell.tsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  alias: { '@': srcRoot },
  plugins: [{ name: 'bell-fixtures', setup(b) {
    b.onResolve({ filter: /notifications\.api$|OwnerNotificationsModal$/ }, (a) => ({ path: a.path, namespace: 'fixture' }))
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => ({
      contents: a.path.includes('notifications.api')
        ? 'export const useMyNotifications = () => ({ data: globalThis.page })'
        : 'export default function OwnerNotificationsModal() { return null }',
    }))
  } }],
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)
const NotificationBell = mod.exports.default
const render = (props, unread) => {
  globalThis.page = unread === undefined ? undefined : { data: [], count: unread, unread_count: unread }
  return renderToStaticMarkup(React.createElement(NotificationBell, props))
}

test('the bell announces how many notifications are unread and shows a dot while any are', () => {
  const html = render({ variant: 'sidebar' }, 3)
  assert.match(html, /aria-label="View notifications, 3 unread"/)
  assert.match(html, /size-2\.5 rounded-full[^>]*bg-\[#e7000b\]/)
  assert.match(html, /aria-haspopup="dialog"/)
  assert.match(html, /aria-expanded="false"/)
})

test('with nothing unread, or still loading, there is no dot', () => {
  const none = render({ variant: 'sidebar' }, 0)
  assert.match(none, /aria-label="View notifications"/)
  assert.doesNotMatch(none, /bg-\[#e7000b\]/)
  assert.doesNotMatch(render({ variant: 'sidebar' }, undefined), /bg-\[#e7000b\]/, 'still loading: no dot')
})

test('sidebar shows the notification label unless collapsed and preserves the unread indicator', () => {
  const expanded = render({ variant: 'sidebar' }, 2)
  assert.match(expanded, />Notifications</)
  assert.doesNotMatch(expanded, /fixed/)
  const compact = render({ variant: 'sidebar', collapsed: true }, 2)
  assert.doesNotMatch(compact, />Notifications</)
  assert.match(compact, /aria-label="View notifications, 2 unread"/)
  const top = render({ variant: 'topbar' }, 2)
  assert.match(top, /ml-auto/)
  assert.doesNotMatch(top, /fixed/)
  assert.match(top, /aria-label="View notifications, 2 unread"/)
})

test('the popover is closed until the bell is pressed, and opens below the bell', () => {
  const source = readFileSync(new URL('./NotificationBell.tsx', import.meta.url), 'utf8')
  assert.match(source, /\{open && <OwnerNotificationsModal/)
  assert.match(source, /placement="below"/)
})

// Structural guarantee: the bell lives in the navigation, so every page that has the navigation has it.
function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? files(full) : [full]
  })
}

test('every page that shows the navigation gets the bell from it, and no page draws a second one', () => {
  const sidebar = readFileSync(new URL('./AppSidebar.tsx', import.meta.url), 'utf8')
  assert.match(sidebar, /id="app-sidebar-drawer"[\s\S]*?<\/nav>\s*<NotificationBell variant="sidebar" \/>/)
  assert.match(sidebar, /<\/nav>\s*<NotificationBell variant="sidebar" collapsed=\{collapsed\} \/>/)
  const applicant = readFileSync(new URL('../../modules/applicants/components/ApplicantApplicationForm.tsx', import.meta.url), 'utf8')
  assert.equal((applicant.match(/<NotificationBell variant="topbar" \/>/g) ?? []).length, 2)

  const pages = files(srcRoot).filter((f) => f.endsWith('.tsx') && !f.endsWith('AppSidebar.tsx'))
  const withNavigation = pages.filter((f) => readFileSync(f, 'utf8').includes('<AppSidebar'))
  assert.ok(withNavigation.length >= 12, `expected the portal pages, found ${withNavigation.length}`)
  for (const page of pages) {
    const text = readFileSync(page, 'utf8')
    if (page.endsWith('NotificationBell.tsx') || page.endsWith('ApplicantApplicationForm.tsx')) continue
    assert.doesNotMatch(text, /aria-label="View notifications"|aria-label=\{`Notifications/, `${page} draws its own bell`)
    assert.doesNotMatch(text, /<NotificationBell/, `${page} should rely on the navigation`)
  }
})
