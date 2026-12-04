import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./OwnerNotificationsModal.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./OwnerPortal.css', import.meta.url), 'utf8')
const dashboard = readFileSync(new URL('./OwnerDashboard.tsx', import.meta.url), 'utf8')
const reports = readFileSync(new URL('./OwnerReports.tsx', import.meta.url), 'utf8')
const managerDashboard = readFileSync(new URL('./ManagerDashboard.tsx', import.meta.url), 'utf8')
const staffDashboard = readFileSync(new URL('./Dashboard.tsx', import.meta.url), 'utf8')

test('notification popover follows accessible anchored-dialog behavior', () => {
  assert.match(source, /role="dialog"/)
  assert.match(source, /aria-labelledby="owner-notifications-title"/)
  assert.match(source, /event\.key === 'Escape'/)
  assert.match(source, /anchorRef\?\.current\?\.getBoundingClientRect\(\)/)
  assert.match(source, /document\.addEventListener\('pointerdown'/)
  assert.match(source, /window\.addEventListener\('resize'/)
  assert.match(source, /window\.addEventListener\('scroll'/)
  assert.match(source, /createPortal\(/)
  assert.match(source, /trigger\?\.focus\(\)/)
})

test('notification modal implements Figma filters and local read state', () => {
  for (const label of ['All', 'Compliance', 'Documents', 'Dispatch', 'Mark all as read']) {
    assert.match(source, new RegExp(label))
  }
  assert.match(source, /setActiveCategory\(tab\.category\)/)
  assert.match(source, /setReadIds\(new Set/)
  assert.match(source, /aria-disabled=\{allRead\}/)
  assert.match(source, /aria-live="polite"/)
})

test('notification modal loads live data and maps every notification_type', () => {
  assert.doesNotMatch(source, /defaultNotifications|Maria Santos|NBI Clearance/)
  assert.match(source, /useMyNotifications\(selfLoaded\)/)
  assert.match(source, /markAllRead\.mutate\(/)
  for (const type of ['Approval', 'Decline', 'Reminder', 'Expiration', 'Deployment']) {
    assert.match(source, new RegExp(`${type}: \\{ avatar:`))
  }
  assert.match(source, /Loading notifications/)
  assert.match(source, /Unable to load notifications/)
})

test('notification modal uses exact local assets and visual dimensions', () => {
  for (const asset of ['avatar-approved.png', 'avatar-rejected.png', 'avatar-expiring.png', 'avatar-renewal.png', 'mark-read.svg', 'status-approved.svg', 'status-rejected.svg', 'unread.svg']) {
    assert.match(source, new RegExp(asset.replace('.', '\\.')))
  }
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
  assert.match(styles, /\.owner-notifications[^}]*width: min\(420px, calc\(100vw - 16px\)\)/s)
  assert.match(styles, /\.owner-notifications[^}]*height: auto/s)
  assert.match(styles, /\.owner-notifications[^}]*max-height: 480px/s)
  assert.match(styles, /\.owner-notifications[^}]*box-sizing: border-box/s)
  assert.match(styles, /\.owner-notifications[^}]*font-family: 'Poppins'/s)
  assert.match(styles, /\.owner-notifications__avatar[^}]*width: 40px/s)
})

test('no page draws its own bell: the shared navigation does, once, for every page', () => {
  for (const page of [dashboard, reports, managerDashboard, staffDashboard]) {
    assert.doesNotMatch(page, /OwnerNotificationsModal|notificationsTrigger|View notifications/)
  }
  const bell = readFileSync(new URL('../../../shared/components/NotificationBell.tsx', import.meta.url), 'utf8')
  assert.match(bell, /ref=\{trigger\}/)
  assert.match(bell, /aria-haspopup="dialog"/)
  assert.match(bell, /aria-expanded=\{open\}/)
  assert.match(bell, /owner-notifications-modal/)
  assert.match(bell, /<OwnerNotificationsModal[\s\S]*?anchorRef=\{trigger\}/)
})

test('the popover can open beside a sidebar bell and stays on screen', () => {
  assert.match(source, /placement\?: 'below' \| 'right'/)
  assert.match(source, /placement === 'right' && rect && rect\.right \+ 8 \+ width <= window\.innerWidth - 8/)
  assert.match(source, /bottom: Math\.max\(8, window\.innerHeight - rect\.bottom\)/)
})
