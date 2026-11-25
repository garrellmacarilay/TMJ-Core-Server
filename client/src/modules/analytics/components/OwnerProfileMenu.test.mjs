import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./OwnerProfileMenu.tsx', import.meta.url), 'utf8')
const sidebar = readFileSync(new URL('./OwnerSidebar.tsx', import.meta.url), 'utf8')

test('owner profile menu uses accessible dialog behavior', () => {
  assert.match(source, /role="dialog"/)
  assert.match(source, /aria-labelledby="owner-profile-menu-name"/)
  assert.match(source, /tabIndex=\{-1\}/)
  assert.match(source, /event\.key === 'Escape'/)
  assert.match(source, /event\.key !== 'Tab'/)
  assert.match(source, /querySelectorAll<HTMLButtonElement>\('button:not\(:disabled\)'\)/)
  assert.match(source, /trigger\?\.focus\(\)/)
  assert.match(source, /document\.addEventListener\('mousedown'/)
})

test('owner profile menu uses local Figma assets and real account data', () => {
  assert.match(source, /profile-menu-avatar\.png/)
  assert.match(source, /profile-menu-account\.svg/)
  assert.match(source, /profile-menu-logout\.svg/)
  assert.match(source, /user\.user_metadata\?\.full_name/)
  assert.match(source, /user\.email/)
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
})

test('owner profile menu logs out through the supplied handler', () => {
  assert.match(source, /onClick=\{\(\) => \{[\s\S]*?onClose\(\)[\s\S]*?onLogout\(\)/)
  assert.match(source, />Log out</)
})

test('owner profile menu opens Account through the supplied handler', () => {
  assert.match(source, /owner-profile-menu__account/)
  assert.match(source, /onClick=\{\(\) => \{[\s\S]*?onClose\(\)[\s\S]*?onAccount\(\)/)
  assert.match(sidebar, /onAccount=\{\(\) => onNavigate\('Account'\)\}/)
})

test('owner sidebar opens the menu instead of logging out immediately', () => {
  assert.match(sidebar, /aria-haspopup="dialog"/)
  assert.match(sidebar, /aria-expanded=\{profileOpen\}/)
  assert.match(sidebar, /aria-controls="owner-profile-menu"/)
  assert.match(sidebar, /<OwnerProfileMenu[\s\S]*?onLogout=\{onLogout\}/)
  assert.doesNotMatch(sidebar, /onClick=\{onLogout\}/)
})
