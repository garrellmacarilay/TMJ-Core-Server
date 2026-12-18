import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const staff = readFileSync(new URL('./Dashboard.tsx', import.meta.url), 'utf8')

test('Staff dashboard shows records and audit history without executive charts', () => {
  assert.match(staff, /<AppSidebar role="HR Staff"/)
  for (const heading of ['Total Active Worker', 'Total Active Client Factory', 'Urgent Alerts', 'Upcoming Renewals', 'Audit Trail']) {
    assert.ok(staff.includes(heading), heading)
  }
  assert.match(staff, /analytics\?\.recent_history/)
  assert.doesNotMatch(staff, /recharts|Workers Distribution|Churn \/ Retention|Last 3 months/)
  assert.match(staff, /onNavigate\('Contract Renewals'\)/)
  assert.match(staff, /hidden=\{!showCompliance\}/)
  assert.match(staff, /useComplianceAlerts\(/)
})
