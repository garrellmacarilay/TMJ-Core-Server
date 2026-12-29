import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ManagerDashboard.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./ManagerDashboard.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')
const navigation = readFileSync(new URL('../../../shared/navigation/navigation.ts', import.meta.url), 'utf8')
const sidebar = readFileSync(new URL('../../../shared/components/AppSidebar.tsx', import.meta.url), 'utf8')

test('manager dashboard matches the approved Admin navigation boundary', () => {
  // The Manager's items come from the shared role navigation, rendered by the shared sidebar.
  const managerItems = navigation.match(/'HR Manager': \[([\s\S]*?)\],/)?.[1] ?? ''
  for (const label of ['Dashboard', 'Deployment Records', 'Factories', 'User Accounts', 'Reports']) {
    assert.match(managerItems, new RegExp(`label: '${label}'`))
  }
  assert.doesNotMatch(managerItems, /Application Review|Master Lists/)
  assert.match(source, /<AppSidebar role="HR Manager" activePage="Dashboard"/)
  assert.match(navigation, /'HR Manager': 'Admin navigation'/)
  assert.match(sidebar, /aria-label=\{ROLE_NAV_ARIA_LABEL\[role\]\}/)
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
  for (const asset of ['worker.svg', 'factory.svg', 'alert.svg']) {
    assert.match(source, new RegExp(asset.replace('.', '\\.')))
  }
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
  assert.match(sidebar, /w-\[240px\]/)
  assert.doesNotMatch(styles, /manager-dashboard__sidebar/)
  assert.match(styles, /\.manager-dashboard__content[^}]*max-width: 1104px/s)
  assert.match(styles, /grid-template-columns: minmax\(0, 1fr\) 360px/)
  assert.match(styles, /@media \(max-width: 767px\)/)
})

test('only HR Manager is routed to the manager presentation', () => {
  assert.match(app, /role === 'HR Manager' \? \([\s\S]*?<ManagerDashboard/)
  assert.match(app, /<Dashboard[\s\S]*?role=\{role!\}/)
  assert.match(app, /role === 'Owner' \? \([\s\S]*?<OwnerDashboard/)
})
