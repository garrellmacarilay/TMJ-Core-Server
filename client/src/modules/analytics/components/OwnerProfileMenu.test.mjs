import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const profileMenu = readFileSync(new URL('../../../shared/components/ProfileMenu.tsx', import.meta.url), 'utf8')
const profileMenuStyles = readFileSync(new URL('../../../shared/components/ProfileMenu.css', import.meta.url), 'utf8')
const sidebar = readFileSync(new URL('./OwnerSidebar.tsx', import.meta.url), 'utf8')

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

test('owner sidebar uses the shared profile menu and maps My Account', () => {
  assert.match(sidebar, /import ProfileMenu from '@\/shared\/components\/ProfileMenu'/)
  assert.match(sidebar, /<ProfileMenu[\s\S]*?onLogout=\{onLogout\}/)
  assert.match(sidebar, /onNavigate\(page === 'My Account' \? 'Account' : page\)/)
  assert.doesNotMatch(sidebar, /OwnerProfileMenu/)
  assert.doesNotMatch(sidebar, /onClick=\{onLogout\}/)
})
