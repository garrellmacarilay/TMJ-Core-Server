import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ManagerDashboard.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./ManagerDashboard.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')

test('manager dashboard matches the approved Admin navigation boundary', () => {
  for (const label of ['Dashboard', 'Deployment Records', 'User Accounts', 'Reports']) {
    assert.match(source, new RegExp(`\\['${label}'`))
  }
  assert.doesNotMatch(source, /\['Application Review'/)
  assert.doesNotMatch(source, /\['Master Lists'/)
  assert.match(source, /aria-label="Admin navigation"/)
})

test('manager dashboard uses live authorized analytics without fabricating retention', () => {
  assert.match(source, /useAnalyticsDashboard\(\)/)
  assert.match(source, /analytics\.active_workers/)
  assert.match(source, /analytics\.total_active_factories/)
  assert.match(source, /analytics\.urgent_alerts/)
  assert.match(source, /analytics\?\.client_drilldown/)
  assert.match(source, /key=\{`\$\{item\.name\}-\$\{index\}`\}/)
  assert.match(source, /Retention percentage unavailable/)
  assert.doesNotMatch(source, /94%|92%|95%|91%|93%|96%/)
})

test('manager dashboard uses local Figma assets and responsive dimensions', () => {
  for (const asset of ['logo.png', 'profile.png', 'dashboard.svg', 'accounts.svg', 'reports.svg', 'collapse.svg', 'bell.svg', 'worker.svg', 'factory.svg', 'alert.svg']) {
    assert.match(source, new RegExp(asset.replace('.', '\\.')))
  }
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
  assert.match(styles, /\.manager-dashboard__sidebar[^}]*width: 240px/s)
  assert.match(styles, /\.manager-dashboard__content[^}]*max-width: 1104px/s)
  assert.match(styles, /grid-template-columns: minmax\(0, 1fr\) 360px/)
  assert.match(styles, /@media \(max-width: 767px\)/)
})

test('only HR Manager is routed to the manager presentation', () => {
  assert.match(app, /role === 'HR Manager' \? \([\s\S]*?<ManagerDashboard/)
  assert.match(app, /<Dashboard[\s\S]*?role=\{role!\}/)
  assert.match(app, /role === 'Owner' \? \([\s\S]*?<OwnerDashboard/)
})
