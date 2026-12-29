import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ContractRenewals.tsx', import.meta.url), 'utf8')
const ownerDashboardSource = readFileSync(new URL('./OwnerDashboard.tsx', import.meta.url), 'utf8')
const managerDashboardSource = readFileSync(new URL('./ManagerDashboard.tsx', import.meta.url), 'utf8')
const staffDashboardSource = readFileSync(new URL('./Dashboard.tsx', import.meta.url), 'utf8')
const navigationSource = readFileSync(new URL('../../../shared/navigation/navigation.ts', import.meta.url), 'utf8')
const sidebarSource = readFileSync(new URL('../../../shared/components/AppSidebar.tsx', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')

test('contract renewals uses the read-only renewals endpoint', () => {
  assert.match(source, /fetchOwnerContractRenewals/)
  assert.match(source, /queryKey: \['contract-renewals'\]/)
  assert.doesNotMatch(source, /useMutation|method:\s*['"](?:POST|PUT|PATCH|DELETE)/)
})

test('contract renewals preserves semantic table and live states', () => {
  assert.match(source, /<table/)
  assert.match(source, /<th scope="col"/)
  assert.match(source, /<th scope="row"/)
  assert.match(source, /Loading contract renewals/)
  assert.match(source, /No contracts are expiring in the next 30–60 days/)
  assert.match(source, /role="alert"/)
})

test("contract renewals keeps each role's own navigation and the local asset boundary", () => {
  // Master prompt §7: Owner = Dashboard, Reports; Manager = 5 items (Factories added 2026-12-29); Staff = 3 items.
  assert.match(navigationSource, /Owner: \[\s*\{ label: 'Dashboard'[\s\S]*?\{ label: 'Reports'[^\]]*\],/)
  assert.match(navigationSource, /'HR Manager': \[\s*\{ label: 'Dashboard'[\s\S]*?'Deployment Records'[\s\S]*?'Factories'[\s\S]*?'User Accounts'[\s\S]*?'Reports'/)
  assert.match(navigationSource, /'HR Staff': \[\s*\{ label: 'Dashboard'[\s\S]*?'Records'[\s\S]*?'Applicants'/)
  assert.doesNotMatch(navigationSource, /label: '(?:Application Review|Contract Renewals)'/)
  assert.match(source, /<AppSidebar role=\{role\} activePage="Dashboard"/)
  assert.match(navigationSource, /Agency Owner/)
  assert.match(source, /aria-label="Back to dashboard"/)
  assert.match(sidebarSource, /\/images\/owner-portal/)
  assert.doesNotMatch(sidebarSource, /figma\.com\/api\/mcp\/asset/)
})

test('only contracts:view roles can navigate to and render the dedicated view', () => {
  assert.match(ownerDashboardSource, /label === 'Urgent Alerts' \? \(\s*<button[^]*?onClick=\{\(\) => onNavigate\('Contract Renewals'\)\}/)
  assert.match(source, /onClick=\{\(\) => onNavigate\('Dashboard'\)\}/)
  for (const dashboard of [ownerDashboardSource, managerDashboardSource, staffDashboardSource]) {
    assert.match(dashboard, /onNavigate\('Contract Renewals'\)/)
  }
  assert.match(appSource, /case 'Contract Renewals':\s+return 'contract-renewals'/)
  assert.match(appSource, /view === 'contract-renewals'/)
  assert.match(appSource, /role === 'Owner' \|\| role === 'HR Manager' \|\| role === 'HR Staff'\s*\? <ContractRenewals role=\{role\}/)
  assert.match(appSource, /view === 'owner-reports'/)
  assert.match(appSource, /role === 'Owner'[\s\S]*?<OwnerReports/)
  assert.match(appSource, /<AccessDeniedView/)
})
