import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./WorkerDashboardView.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./WorkerDashboardView.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')
const navigation = readFileSync(new URL('../../../shared/navigation/navigation.ts', import.meta.url), 'utf8')

test('worker portal matches the Figma dashboard structure with local assets', () => {
  for (const label of ['Dashboard', 'Compliance Complete', 'Missing Documents', 'Contract Ends In', 'Compliance Requirements', 'My Documents']) {
    assert.match(source, new RegExp(label))
  }
  for (const asset of ['status.svg', 'contract.svg', 'bell.svg', 'compliance.svg', 'missing.svg', 'contract-end.svg', 'done.svg', 'failed.svg', 'complete.svg', 'partial.svg']) {
    assert.match(source, new RegExp(asset.replace('.', '\\.')))
  }
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
  assert.doesNotMatch(styles, /worker-portal__sidebar/)
  assert.match(styles, /padding: 24px 48px 48px/)
  assert.match(styles, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/)
})

test('worker portal derives every status from the authenticated worker response', () => {
  assert.match(source, /useWorkerDashboard\(\)/)
  assert.match(source, /requirements\.filter/)
  assert.match(source, /deployment\?\.contract_end/)
  assert.match(source, /notifications\.filter/)
  assert.match(source, /documentCategories\.map/)
  assert.doesNotMatch(source, /9\/10|45 days|Juan Dela Cruz/)
})

test('worker-only routing and document actions stay explicit', () => {
  assert.match(app, /if \(isEmployee\)[\s\S]*?<WorkerDashboardView/)
  assert.match(source, /open=\{selectedRequirement !== null\}/)
  assert.match(source, /title="Re-upload Document"/)
  assert.match(source, /Document-category preview is not available from the current worker API/)
  assert.match(source, /<AppSidebar[\s\S]*?role="Employee"[\s\S]*?onNavigate=/)
  assert.match(source, /<OwnerNotificationsModal[\s\S]*?anchorRef=\{notificationsTrigger\}/)
  assert.match(source, /items=\{notificationItems\}/)
  assert.match(source, /onMarkRead=\{\(id\) => markRead\.mutate\(id\)\}/)
  assert.doesNotMatch(source, /<Modal open=\{activePanel === 'notifications'\}/)
  assert.match(navigation, /Employee: 'Worker navigation'/)
  assert.match(source, /aria-busy="true"/)
})

test('the requirement View modal shows its details on a white surface with a visible border', () => {
  const tile = styles.match(/\.worker-portal__detail-panel dl > div \{([^}]*)\}/)?.[1] ?? ''
  assert.match(tile, /background: #ffffff;/)
  assert.match(tile, /border: 1px solid var\(--worker-border\)/)
  assert.doesNotMatch(tile, /#f9f9f9|#f5f5f5|#fafafa/)
  // The modal is portalled outside .worker-portal, so the variable must be declared on the panel itself,
  // otherwise the border silently computes to none.
  assert.match(styles, /\.worker-portal__detail-panel \{ --worker-border: #e2e8f0;/)
  // Label/value text keeps its dark ink on the white tile.
  assert.match(styles, /\.worker-portal__detail-panel dt \{ color: #525252;/)
})

test('worker portal stays usable on narrow screens and reduced motion', () => {
  assert.match(styles, /@media \(max-width: 767px\)/)
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/)
  assert.match(styles, /overflow-x: auto/)
  assert.match(styles, /outline: 3px solid/)
})

test('worker View buttons name what they open', () => {
  const src = readFileSync(new URL('./WorkerDashboardView.tsx', import.meta.url), 'utf8')
  assert.match(src, /aria-label=\{`View \$\{requirement\.requirement_name\}`\}/)
  assert.match(src, /aria-label=\{`View \$\{group\.label\}`\}/)
})
