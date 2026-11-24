import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ContractRenewals.tsx', import.meta.url), 'utf8')
const ownerDashboardSource = readFileSync(new URL('./OwnerDashboard.tsx', import.meta.url), 'utf8')
const ownerSidebarSource = readFileSync(new URL('./OwnerSidebar.tsx', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')

test('contract renewals uses the owner-only read endpoint', () => {
  assert.match(source, /fetchOwnerContractRenewals/)
  assert.match(source, /owner-contract-renewals/)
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

test('contract renewals matches the owner navigation and local asset boundary', () => {
  for (const label of ['Dashboard', 'Reports']) {
    assert.match(ownerSidebarSource, new RegExp(`['"]${label}['"]`))
  }
  assert.doesNotMatch(ownerSidebarSource, /['"]Deployment Records['"]|['"]User Accounts['"]|['"]Application Review['"]/)
  assert.match(source, /<OwnerSidebar activePage="Dashboard"/)
  assert.match(ownerSidebarSource, /Agency Owner/)
  assert.match(source, /aria-label="Back to dashboard"/)
  assert.match(ownerSidebarSource, /\/images\/owner-portal/)
  assert.doesNotMatch(ownerSidebarSource, /figma\.com\/api\/mcp\/asset/)
})

test('only Agency Owner can navigate to and render the dedicated view', () => {
  assert.match(ownerDashboardSource, /onNavigate\('Contract Renewals'\)/)
  assert.match(appSource, /case 'Contract Renewals':\s+return 'contract-renewals'/)
  assert.match(appSource, /view === 'contract-renewals'/)
  assert.match(appSource, /role === 'Owner'[\s\S]*?<ContractRenewals/)
  assert.match(appSource, /view === 'owner-reports'/)
  assert.match(appSource, /role === 'Owner'[\s\S]*?<OwnerReports/)
  assert.match(appSource, /<AccessDeniedView/)
})
