import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import React from 'react'
globalThis.h = React.createElement
import { renderToStaticMarkup } from 'react-dom/server'

// Bundle the real AppSidebar with only the two things that need a browser/data layer replaced.
const result = await build({
  entryPoints: [fileURLToPath(new URL('./AppSidebar.tsx', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  alias: { '@': fileURLToPath(new URL('../..', import.meta.url)) },
  plugins: [{ name: 'app-sidebar-fixtures', setup(b) {
    b.onResolve({ filter: /useApplicationReview|useHrRecords|useAvatar|ProfileMenu|NotificationBell/ }, (args) => ({ path: args.path, namespace: 'fixture' }))
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
      contents: args.path.includes('useApplicationReview')
        ? 'export const usePendingApplicationCount = (enabled) => { globalThis.pendingEnabled = enabled; return globalThis.pending }'
        : args.path.includes('useHrRecords')
          ? 'export const usePendingFactoryDeletionCount = (enabled) => { globalThis.pendingDeletionsEnabled = enabled; return globalThis.pendingDeletions }'
        : args.path.includes('NotificationBell')
          ? "export default function NotificationBell(props) { return globalThis.h('button', { type: 'button', 'data-bell': props.variant, 'aria-label': 'View notifications' }) }"
        : args.path.includes('useAvatar')
          ? 'export const useAvatarUrl = (userId) => { globalThis.avatarUserId = userId; return { data: globalThis.avatarUrl ?? null } }'
          : 'export default function ProfileMenu(props) { globalThis.profileMenuAvatar = props.avatarUrl; return props.children }',
    }))
  } }],
})
const module = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports)
const AppSidebar = module.exports.default
const source = readFileSync(new URL('./AppSidebar.tsx', import.meta.url), 'utf8')

function render(role, activePage, extra = {}) {
  globalThis.pending = { data: 4, isLoading: false, isError: false }
  globalThis.pendingDeletions ??= { data: 2, isLoading: false, isError: false }
  return renderToStaticMarkup(React.createElement(AppSidebar, {
    role, activePage, user: { id: 'u1', email: 'someone@example.com', user_metadata: { full_name: 'Maria Santos' } },
    onLogout() {}, onNavigate() {}, ...extra,
  }))
}
// Item labels come from the navigation landmark only (the top bar and collapse button are not nav items).
const labelsIn = (html) => [...(html.match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? '').matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => m[1])

test('each role sees exactly its own navigation, in order, under its own landmark', () => {
  const expected = {
    Owner: ['Dashboard', 'Reports'],
    'HR Manager': ['Dashboard', 'Deployment Records', 'Factories', 'User Accounts', 'Reports'],
    'HR Staff': ['Dashboard', 'Records', 'Applicants'],
    Employee: ['Dashboard'],
  }
  const landmark = { Owner: 'Owner navigation', 'HR Manager': 'Admin navigation', 'HR Staff': 'Staff navigation', Employee: 'Worker navigation' }
  for (const [role, labels] of Object.entries(expected)) {
    const html = render(role, 'Dashboard')
    assert.deepEqual(labelsIn(html), labels, `${role} items`)
    assert.match(html, new RegExp(`<nav aria-label="${landmark[role]}"`))
  }
})

test('the active item is marked for assistive tech and styled; others are not', () => {
  const html = render('HR Manager', 'User Accounts')
  assert.match(html, /aria-label="User Accounts" aria-current="page"[^>]*bg-\[#feefe9\]/)
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1)
  assert.equal((render('HR Manager', null).match(/aria-current="page"/g) ?? []).length, 0)
})

test('only HR Staff gets the pending-applications badge, and only HR Staff fetches it', () => {
  const staff = render('HR Staff', 'Applicants')
  assert.equal(globalThis.pendingEnabled, true)
  assert.match(staff, /aria-label="4 pending applications"/)
  assert.doesNotMatch(render('HR Manager', 'Dashboard'), /pending applications/)
  assert.equal(globalThis.pendingEnabled, false)
  globalThis.pending = { data: undefined, isLoading: true, isError: false }
  assert.match(renderToStaticMarkup(React.createElement(AppSidebar, { role: 'HR Staff', activePage: 'Dashboard', user: { id: 'u', user_metadata: {} }, onLogout() {}, onNavigate() {} })), /Loading pending applications/)
  globalThis.pending = { data: undefined, isLoading: false, isError: true }
  assert.match(renderToStaticMarkup(React.createElement(AppSidebar, { role: 'HR Staff', activePage: 'Dashboard', user: { id: 'u', user_metadata: {} }, onLogout() {}, onNavigate() {} })), /Application count unavailable/)
})

test('only HR Manager gets the pending-deletions badge, and only HR Manager fetches it', () => {
  assert.match(render('HR Manager', 'Factories'), /aria-label="2 pending factory deletions"[^>]*>2</)
  assert.equal(globalThis.pendingDeletionsEnabled, true)
  for (const role of ['HR Staff', 'Owner', 'Employee']) {
    assert.doesNotMatch(render(role, 'Dashboard'), /factory deletion/i)
    assert.equal(globalThis.pendingDeletionsEnabled, false, role)
  }
  globalThis.pendingDeletions = { data: undefined, isLoading: true, isError: false }
  assert.match(render('HR Manager', 'Dashboard'), /Loading pending factory deletions/)
  globalThis.pendingDeletions = { data: undefined, isLoading: false, isError: true }
  assert.match(render('HR Manager', 'Dashboard'), /Factory deletion count unavailable/)
  delete globalThis.pendingDeletions
})

test('the sidebar is pinned to the viewport: only the nav scrolls and the profile stays at the bottom', () => {
  const html = render('HR Staff', 'Dashboard')
  assert.match(html, /<aside id="app-sidebar"[^>]*class="[^"]*\bsticky\b[^"]*\btop-0\b[^"]*\bh-dvh\b/)
  assert.match(html, /<div class="[^"]*\bmin-h-0\b[^"]*\bflex-1\b[^"]*\boverflow-y-auto\b[^"]*"><nav /)
  assert.ok(html.indexOf('</nav>') < html.indexOf('rounded-full object-cover'), 'profile comes after the nav')
  assert.match(source, /className=\{cn\('flex h-\[52px\] w-full shrink-0 items-center/)
  assert.match(source, /print:hidden/)
})

test('icons are inline SVG that follow the text colour, and the display name falls back sensibly', () => {
  const html = render('HR Staff', 'Dashboard')
  assert.match(html, /<svg aria-hidden="true"[^>]*stroke="currentColor"/)
  assert.doesNotMatch(html, /<img[^>]*\.svg/)
  assert.match(html, /<strong[^>]*>Maria Santos<\/strong>/)
  assert.match(render('Owner', 'Dashboard', { displayName: 'Override Name', roleLabel: 'Custom role' }), /Override Name[\s\S]*Custom role/)
  const demo = renderToStaticMarkup(React.createElement(AppSidebar, { role: 'HR Staff', activePage: null, user: { id: 'd', email: 'staff@tmj-demo.com', user_metadata: { full_name: 'Demo Staff' } }, onLogout() {}, onNavigate() {} }))
  assert.match(demo, /<strong[^>]*>staff<\/strong>/)
})

test('below 1024px a top bar with a hamburger replaces the desktop sidebar', () => {
  const html = render('HR Manager', 'Dashboard')
  assert.match(html, /<header id="app-topbar" class="[^"]*\bsticky\b[^"]*\blg:hidden\b[^"]*"[\s\S]*?aria-label="Open navigation menu" aria-expanded="false" aria-controls="app-sidebar-drawer"/)
  assert.match(html, /<aside id="app-sidebar"[^>]*class="[^"]*\bhidden\b[^"]*\blg:flex\b/)
  // The drawer is only mounted while open, so a closed page has no drawer markup (and no duplicate landmarks).
  assert.doesNotMatch(html, /id="app-sidebar-drawer"/)
  assert.equal((html.match(/<nav /g) ?? []).length, 1)
  assert.match(source, /const DESKTOP_QUERY = '\(min-width: 1024px\)'/)
})

test('the drawer is an accessible modal that closes the ways users expect', () => {
  assert.match(source, /id="app-sidebar-drawer"[\s\S]*?role="dialog"[\s\S]*?aria-modal="true"[\s\S]*?aria-label="Navigation menu"/)
  assert.match(source, /aria-label="Close navigation menu"/)
  assert.match(source, /event\.key === 'Escape'/)
  assert.match(source, /event\.key !== 'Tab'/) // focus trap
  assert.match(source, /hamburger\.current\?\.focus\(\)/) // focus returns to the opener
  assert.match(source, /document\.body\.style\.overflow = 'hidden'/)
  assert.match(source, /document\.body\.style\.overflow = previousOverflow/)
  assert.match(source, /desktop\.addEventListener\('change', onResize\)/) // resizing up to desktop closes it
  assert.match(source, /onClick=\{\(\) => closeDrawer\(\)\}/) // backdrop and close button
  // Choosing a page, or an action from the profile menu, also closes it.
  assert.match(source, /navItems\(false, \(\) => closeDrawer\(false\)\)/)
  assert.match(source, /profile\(false, \(\) => closeDrawer\(false\)\)/)
})

test('every page that renders the sidebar stacks its root as a column on small screens', () => {
  const walk = (dir) => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
  const pages = walk(fileURLToPath(new URL('../../modules', import.meta.url)))
    .filter((path) => path.endsWith('.tsx'))
    .map((path) => [path, readFileSync(path, 'utf8')])
    .filter(([, text]) => text.includes('<AppSidebar'))
  assert.ok(pages.length >= 12, `expected every portal page to use AppSidebar, found ${pages.length}`)
  for (const [path, text] of pages) {
    assert.match(text, /max-lg:flex-col/, `${path} must add max-lg:flex-col to its root so the top bar sits above the content`)
  }
})

test('the sidebar shows the signed-in user\'s own photo, and the default avatar when there is none', () => {
  globalThis.avatarUrl = 'https://signed.example/me.png?sig=1'
  const withPhoto = render('Employee', 'Dashboard')
  assert.match(withPhoto, /<img src="https:\/\/signed\.example\/me\.png\?sig=1"[^>]*rounded-full/)
  assert.equal(globalThis.avatarUserId, 'u1', 'the photo lookup is keyed by the signed-in user')
  assert.equal(globalThis.profileMenuAvatar, 'https://signed.example/me.png?sig=1', 'the profile menu popover gets the same photo')

  globalThis.avatarUrl = null
  const without = render('Employee', 'Dashboard')
  assert.match(without, /<img src="\/images\/owner-portal\/profile\.png"[^>]*rounded-full/)
  assert.equal(globalThis.profileMenuAvatar, undefined)
  delete globalThis.avatarUrl
})

test('page stylesheets cannot restyle the navigation: its buttons revert to the layered cascade', () => {
  const css = readFileSync(new URL('../../styles/globals.css', import.meta.url), 'utf8')
  assert.match(css, /#app-sidebar button,\s*#app-sidebar-drawer button,\s*#app-topbar button \{\s*font: revert-layer;\s*\}/)
  // The rule only reaches the top bar if the component carries that id.
  assert.match(readFileSync(new URL('./AppSidebar.tsx', import.meta.url), 'utf8'), /<header id="app-topbar"/)
})

test('each sidebar role gets one notification bell immediately after its page links', () => {
  for (const role of ['Owner', 'HR Manager', 'HR Staff', 'Employee']) {
    for (const activePage of ['Dashboard', null]) {
      const html = render(role, activePage)
      assert.equal((html.match(/data-bell="sidebar"/g) ?? []).length, 1, role)
      assert.match(html, /<\/nav><button[^>]*data-bell="sidebar"[^>]*><\/button><\/div>/)
    }
  }
})
