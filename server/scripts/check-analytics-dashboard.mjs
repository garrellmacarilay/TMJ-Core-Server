// Programmatic validation of US-4.5 HR Manager Analytics Dashboard.
// Run: node scripts/check-analytics-dashboard.mjs (from server/)
// Follows the check-compliance-alerts.mjs house style: a source-scan +
// live-API assertion program, run with tsx, cleaned up afterwards.
//
// Covers:
//  1. AC1 — Metrics: Total Active Headcount, Active Factories, Urgent Alerts
//     counter, all derived on read from the roster (no stored analytics
//     column, no trigger — the `compliance_status` trigger design stays an
//     open issue; urgent alerts reuse summarizeRequirements so this counter
//     and US-4.2's overview counter cannot drift apart).
//  2. AC2 — Charts: department/client drill-down (distinct worker counts per
//     bucket) + churn/retention trend (contracts ended vs active headcount,
//     last 3 calendar months, buckets bounded on BOTH sides so old Ended
//     contracts cannot land in the oldest month).
//  3. AC3 — Upcoming renewals: latest non-Ended deployment contract ending
//     in [today+30, today+60], sorted soonest first.
//  4. AC4 — Recent history audit feed: the latest logs rows filtered to
//     CRUD actions (Create/Update/Delete) with the actor's name via the
//     profiles embed; a failing logs query throws (not silent-empty).
//  5. RBAC + wiring: route registered BEFORE '/employees/:id' behind
//     requireRole(hrRoles); the client hook invalidates analytics on every
//     HR mutation so derived metrics stay current.
//  6. LIVE API: the roster embed (deployment + company join + requirements)
//     and the logs CRUD filter parse against the live PostgREST API; anon
//     reads stay RLS-rejected (zero rows).

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert'

const root = process.cwd()

// --- Source scans ------------------------------------------------------------
const workerService = readFileSync(join(root, 'src/modules/employees/services/worker.service.ts'), 'utf8')
const hrController = readFileSync(join(root, 'src/modules/employees/controllers/hr.controller.ts'), 'utf8')
const workerRoutes = readFileSync(join(root, 'src/modules/employees/routes/worker.routes.ts'), 'utf8')
const useHrRecords = readFileSync(join(root, '../client/src/modules/employees/hooks/useHrRecords.ts'), 'utf8')
const hrApi = readFileSync(join(root, '../client/src/modules/employees/api/hr.api.ts'), 'utf8')
const dashboard = readFileSync(join(root, '../client/src/modules/analytics/components/Dashboard.tsx'), 'utf8')

// --- 1. AC1: the three headline metrics ---------------------------------------
const analyticsBlock = workerService.split('async getAnalyticsDashboard')[1]?.split('async getDeploymentRecord')[0] ?? ''
assert.ok(analyticsBlock.length > 0, 'getAnalyticsDashboard not found in worker.service.ts')
assert.ok(analyticsBlock.includes('active_workers'), 'Total Active Headcount metric missing')
assert.ok(analyticsBlock.includes("status === 'Active'"), 'active headcount does not derive from the profile status')
assert.ok(analyticsBlock.includes('total_active_factories'), 'Active Factories metric missing')
assert.ok(analyticsBlock.includes("status !== 'Ended'"), 'active factories do not derive from non-Ended deployments')
assert.ok(analyticsBlock.includes('urgent_alerts'), 'Urgent Alerts counter missing')
// Urgent alerts reuse the US-4.2 summary so the two dashboard counters agree.
assert.ok(
  analyticsBlock.includes('summarizeRequirements') && /expired > 0 \|\| summary\.expiring_soon > 0/.test(analyticsBlock),
  'urgent_alerts does not reuse summarizeRequirements — it would drift from the US-4.2 overview counter'
)
// Read-derived discipline: no writes, no stored analytics state.
assert.ok(!analyticsBlock.includes('.insert('), 'the analytics endpoint writes rows — metrics must stay derived on read')
assert.ok(!analyticsBlock.includes('.update('), 'the analytics endpoint mutates rows — metrics must stay derived on read')
console.log('1. metrics (headcount / factories / urgent alerts) derived on read OK')

// --- 2. AC2: drill-down + churn/retention trend --------------------------------
assert.ok(analyticsBlock.includes('department_drilldown'), 'department drill-down missing')
assert.ok(analyticsBlock.includes('client_drilldown'), 'client drill-down missing')
assert.ok(analyticsBlock.includes('churn_retention'), 'churn/retention trend missing')
assert.ok(analyticsBlock.includes('contracts_ended'), 'trend does not count contracts ended')
// The 3-month window: buckets bounded on both sides.
assert.ok(analyticsBlock.includes('monthStarts'), 'trend window has no explicit month-start bound — old Ended contracts would land in the oldest bucket')
assert.ok(analyticsBlock.includes("getDate() + 0") === false, 'unexpected placeholder')
assert.ok(/for \(let i = 2; i >= 0; i--\)/.test(analyticsBlock), 'trend window is not the last 3 months')
// Chart consumption: the Dashboard renders real charts from the payload and
// the hardcoded placeholder distribution array is gone.
assert.ok(!dashboard.includes('ABC Logistics'), 'Dashboard still hardcodes the placeholder distribution array')
assert.ok(dashboard.includes('BarChart') && dashboard.includes('client_drilldown') && dashboard.includes('department_drilldown'), 'Dashboard does not render the drill-down chart from the analytics payload')
assert.ok(dashboard.includes('churn_retention'), 'Dashboard does not render the churn/retention trend from the analytics payload')
assert.ok(!dashboard.includes('chartGrid'), 'Dashboard still renders the static Figma line-chart images instead of the real trend')
console.log('2. drill-down + churn/retention trend derived and rendered OK')

// --- 3. AC3: upcoming renewals (30–60 day window) -------------------------------
assert.ok(analyticsBlock.includes('getDate() + 30') && analyticsBlock.includes('getDate() + 60'), 'the 30–60 day renewal window is not built')
assert.ok(analyticsBlock.includes("status === 'Ended'") || analyticsBlock.includes("latest.status === 'Ended'"), 'renewals do not exclude Ended contracts')
assert.ok(analyticsBlock.includes('days_remaining'), 'renewals do not compute days_remaining')
// Sorted soonest-first so the most time-critical renewal surfaces first.
assert.ok(/upcoming_renewals\.sort\(\(a, b\) => a\.days_remaining - b\.days_remaining\)/.test(analyticsBlock), 'renewals are not sorted soonest-first')
assert.ok(dashboard.includes('upcoming_renewals'), 'Dashboard does not render the analytics renewals list')
assert.ok(!/const renewals = upcomingRenewals\(overview/.test(dashboard), 'Dashboard still derives renewals from the compliance overview instead of the analytics endpoint')
console.log('3. upcoming renewals (30–60 days, soonest first) OK')

// --- 4. AC4: recent history audit feed -------------------------------------------
assert.ok(analyticsBlock.includes("in('action', ['Create', 'Update', 'Delete'])"), 'the audit feed does not filter to CRUD actions')
assert.ok(analyticsBlock.includes('profile:profiles(first_name'), 'the audit feed does not join the actor name')
assert.ok(analyticsBlock.includes('Failed to load recent history'), 'a failing audit-feed query would silently read as no history')
assert.ok(dashboard.includes('recent_history'), 'Dashboard does not render the recent-history feed')
console.log('4. recent-history CRUD audit feed OK')

// --- 5. RBAC + wiring -------------------------------------------------------------
assert.ok(hrController.includes('analytics'), 'hr.controller.ts does not expose the analytics handler')
const analyticsRouteLineIdx = workerRoutes.split('\n').findIndex((l) => l.includes("workerRouter.get('/employees/analytics'"))
const detailRouteLineIdx = workerRoutes.split('\n').findIndex((l) => l.includes("workerRouter.get('/employees/:id'"))
assert.ok(analyticsRouteLineIdx !== -1 && detailRouteLineIdx !== -1 && analyticsRouteLineIdx < detailRouteLineIdx, 'analytics route registered after /employees/:id — it would 404')
const analyticsRouteLine = workerRoutes.split('\n').find((l) => l.includes('/employees/analytics')) ?? ''
assert.ok(analyticsRouteLine.includes('requireRole(hrRoles)'), 'analytics route is not behind requireRole(hrRoles)')
// Client: hook exists and every HR mutation invalidates the analytics key.
assert.ok(useHrRecords.includes('HR_ANALYTICS_QUERY_KEY'), 'analytics query key constant missing')
for (const hook of ['useCreateHrRecord', 'useUpdateHrRecord', 'useArchiveHrRecord', 'useUpdateHrRequirement']) {
  const hookBody = useHrRecords.split(`export function ${hook}`)[1]?.split('export function')[0] ?? ''
  assert.ok(hookBody.includes('HR_ANALYTICS_QUERY_KEY'), `${hook} does not invalidate the analytics dashboard`)
}
assert.ok(hrApi.includes('fetchAnalyticsDashboard') && hrApi.includes('/employees/analytics'), 'client API function for the analytics endpoint missing')
console.log('5. analytics route HR-guarded (before /employees/:id); mutations invalidate the dashboard OK')

// --- 6. LIVE API validation ---------------------------------------------------------
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)

// 6a. The roster embed the analytics query uses (profiles + deployment +
//     company join + requirement rows) must parse against the live API.
const shapeProbe = await sb.from('employees').select(
  'id, employee_no, created_at, ' +
  'profiles!inner(status, first_name, middle_name, last_name), ' +
  'deployment(id, department, company_id, company:client_companies(company_name), contract_end, status, created_at), ' +
  'employee_requirements(status, expiration_date)'
).limit(1)
assert.equal(shapeProbe.error, null, 'analytics roster embed rejected: ' + (shapeProbe.error?.message ?? ''))
console.log('6a. analytics roster embed valid OK')

// 6b. The logs CRUD filter parses (in() over the audit_action enum).
const logsProbe = await sb.from('logs').select('id, profile_id, module, action, old_values, new_values, ip_address, created_at').in('action', ['Create', 'Update', 'Delete']).limit(1)
assert.equal(logsProbe.error, null, 'logs CRUD filter rejected: ' + (logsProbe.error?.message ?? ''))
console.log('6b. logs CRUD filter (in over audit_action) valid OK')

// 6c. Anon reads expose nothing — analytics can only be reached with an
//     HR-role Bearer token (RLS filters SELECT rows to an empty set).
const anonEmployees = await sb.from('employees').select('id')
assert.equal(anonEmployees.error, null, 'employees anon probe errored unexpectedly: ' + (anonEmployees.error?.message ?? ''))
assert.equal(anonEmployees.data?.length ?? -1, 0, 'anon token can read employees rows — RLS exposure')
const anonLogs = await sb.from('logs').select('id')
assert.equal(anonLogs.error, null, 'logs anon probe errored unexpectedly: ' + (anonLogs.error?.message ?? ''))
assert.equal(anonLogs.data?.length ?? -1, 0, 'anon token can read logs rows — RLS exposure')
console.log('6c. anon analytics reads expose zero rows OK (RLS)')

console.log('LIVE CHECKS PASSED')
`

const srcDir = join(root, 'src')
const tmpFile = join(srcDir, 'check-analytics-dashboard.tmp.mts')
writeFileSync(tmpFile, prog)
try {
  execSync('npx tsx --env-file=.env src/check-analytics-dashboard.tmp.mts', {
    stdio: 'inherit',
    cwd: root,
  })
} catch (err) {
  unlinkSync(tmpFile)
  throw err
}
unlinkSync(tmpFile)
console.log('check-analytics-dashboard: ALL CHECKS PASSED')