import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./OwnerNotificationsModal.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./OwnerPortal.css', import.meta.url), 'utf8')

test('notification modal follows accessible dialog behavior', () => {
  assert.match(source, /role="dialog"/)
  assert.match(source, /aria-modal="true"/)
  assert.match(source, /aria-labelledby="owner-notifications-title"/)
  assert.match(source, /event\.key === 'Escape'/)
  assert.match(source, /querySelectorAll<HTMLButtonElement>\('button:not\(:disabled\)'\)/)
  assert.match(source, /trigger\?\.focus\(\)/)
  assert.match(source, /event\.target === event\.currentTarget/)
})

test('notification modal implements Figma filters and local read state', () => {
  for (const label of ['All', 'Compliance', 'Documents', 'Dispatch', 'Mark all as read']) {
    assert.match(source, new RegExp(label))
  }
  assert.match(source, /setActiveCategory\(tab\.category\)/)
  assert.match(source, /setReadIds\(new Set/)
  assert.match(source, /aria-live="polite"/)
})

test('notification modal uses exact local assets and visual dimensions', () => {
  for (const asset of ['avatar-approved.png', 'avatar-rejected.png', 'avatar-expiring.png', 'avatar-renewal.png', 'mark-read.svg', 'status-approved.svg', 'status-rejected.svg', 'unread.svg']) {
    assert.match(source, new RegExp(asset.replace('.', '\\.')))
  }
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
  assert.match(styles, /\.owner-notifications[^}]*width: 600px/s)
  assert.match(styles, /\.owner-notifications__avatar[^}]*width: 48px/s)
})
