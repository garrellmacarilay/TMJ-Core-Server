import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const profileMenu = readFileSync(new URL('../../../shared/components/ProfileMenu.tsx', import.meta.url), 'utf8')
const profileMenuStyles = readFileSync(new URL('../../../shared/components/ProfileMenu.css', import.meta.url), 'utf8')
const sidebar = readFileSync(new URL('../../../shared/components/AppSidebar.tsx', import.meta.url), 'utf8')
const app = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')

test('shared profile menu uses accessible menu behavior', () => {
  assert.match(profileMenu, /role="menu"/)
  assert.match(profileMenu, /aria-haspopup="menu"/)
  assert.match(profileMenu, /aria-expanded=\{open\}/)
  assert.match(profileMenu, /event\.key === 'Escape'/)
  assert.match(profileMenu, /event\.key === 'Tab'/)
  assert.match(profileMenu, /\['ArrowDown', 'ArrowUp', 'Home', 'End'\]/)
  assert.match(profileMenu, /trigger\.current\?\.focus\(\)/)
  assert.match(profileMenu, /document\.addEventListener\('pointerdown'/)
})

test('shared profile menu matches the Figma assets and geometry', () => {
  assert.match(profileMenu, /profile-menu-avatar\.png/)
  assert.match(profileMenu, /profile-menu-account\.svg/)
  assert.match(profileMenu, /profile-menu-logout\.svg/)
  assert.match(profileMenu, /user\.user_metadata\?\.full_name/)
  assert.match(profileMenu, /user\.email/)
  assert.match(profileMenuStyles, /width: min\(260px, calc\(100vw - 16px\)\)/)
  assert.match(profileMenuStyles, /height: 160px/)
  assert.match(profileMenuStyles, /border-radius: 14px/)
  assert.doesNotMatch(profileMenu, /figma\.com\/api\/mcp\/asset/)
})

test('shared profile menu exposes account and logout actions', () => {
  assert.match(profileMenu, /onNavigate\?\.\('My Account'\)/)
  assert.match(profileMenu, />\s*Account\s*</)
  assert.match(profileMenu, /onLogout\(\)/)
  assert.match(profileMenu, />\s*Log out\s*</)
})

test('the shared sidebar uses the shared profile menu and My Account is routed', () => {
  assert.match(sidebar, /import ProfileMenu from '@\/shared\/components\/ProfileMenu'/)
  // Logout and Account both go through the page's handlers (the drawer closes first on mobile).
  assert.match(sidebar, /<ProfileMenu[\s\S]*?onLogout=\{\(\) => \{[\s\S]*?onLogout\(\)/)
  assert.match(sidebar, /<ProfileMenu[\s\S]*?onNavigate=\{\(page\) => \{[\s\S]*?onNavigate\(page\)/)
  assert.match(app, /case 'Account':\s+case 'My Account':\s+return 'my-account'/)
  assert.doesNotMatch(sidebar, /OwnerProfileMenu/)
  assert.doesNotMatch(sidebar, /onClick=\{onLogout\}/)
})
