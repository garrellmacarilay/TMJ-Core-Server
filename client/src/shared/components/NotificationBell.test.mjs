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

test('the bell announces how many notifications are unread and shows that number in the sidebar', () => {
  const html = render({ variant: 'sidebar' }, 3)
  assert.match(html, /aria-label="View notifications, 3 unread"/)
  assert.match(html, />Notifications</)
  assert.match(html, /bg-\[#e7000b\][^>]*>3</)
  assert.match(html, /aria-haspopup="dialog"/)
  assert.match(html, /aria-expanded="false"/)
})

test('with nothing unread there is no badge, and a collapsed sidebar shows only the icon and a dot', () => {
  const none = render({ variant: 'sidebar' }, 0)
  assert.match(none, /aria-label="View notifications"/)
  assert.doesNotMatch(none, /bg-\[#e7000b\]/)
  const collapsed = render({ variant: 'sidebar', collapsed: true }, 5)
  assert.doesNotMatch(collapsed, />Notifications</)
  assert.match(collapsed, /size-2\.5 rounded-full[^>]*bg-\[#e7000b\]/)
  assert.doesNotMatch(render({ variant: 'sidebar' }, undefined), /bg-\[#e7000b\]/, 'still loading: no badge')
})

test('large counts are capped and the top bar variant is an icon button', () => {
  assert.match(render({ variant: 'sidebar' }, 250), />99\+</)
  const top = render({ variant: 'topbar' }, 2)
  assert.match(top, /ml-auto size-11/)
  assert.doesNotMatch(top, />Notifications</)
  assert.match(top, /aria-label="View notifications, 2 unread"/)
})

test('the popover is closed until the bell is pressed and opens beside the sidebar bell, below the top-bar bell', () => {
  const source = readFileSync(new URL('./NotificationBell.tsx', import.meta.url), 'utf8')
  assert.match(source, /\{open && \(\s*<OwnerNotificationsModal/)
  assert.match(source, /placement=\{variant === 'sidebar' \? 'right' : 'below'\}/)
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
  assert.match(sidebar, /<NotificationBell variant="topbar" \/>/)
  assert.match(sidebar, /<NotificationBell variant="sidebar" collapsed=\{collapsed\} \/>/)

  const pages = files(srcRoot).filter((f) => f.endsWith('.tsx') && !f.endsWith('AppSidebar.tsx'))
  const withNavigation = pages.filter((f) => readFileSync(f, 'utf8').includes('<AppSidebar'))
  assert.ok(withNavigation.length >= 12, `expected the portal pages, found ${withNavigation.length}`)
  for (const page of pages) {
    const text = readFileSync(page, 'utf8')
    if (page.endsWith('NotificationBell.tsx')) continue
    assert.doesNotMatch(text, /aria-label="View notifications"|aria-label=\{`Notifications/, `${page} draws its own bell`)
    assert.doesNotMatch(text, /<NotificationBell/, `${page} should rely on the navigation`)
  }
})
