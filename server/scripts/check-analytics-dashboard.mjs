// Programmatic validation of US-4.5 HR Manager Analytics Dashboard.
// Run: node scripts/check-analytics-dashboard.mjs (from server/)
// Follows the check-compliance-alerts.mjs house style: a source-scan +
// live-API assertion program, run with tsx, cleaned up afterwards.
//
// Covers:
//  1. AC1 — Metrics: Total Active Headcount, Active Factories, Urgent Alerts
//     counter, all derived on read from the roster (no stored analytics
//     column, no trigger — compliance_status is computed in the database on
//     read, TMJ-060; urgent alerts read the same employee_compliance view as
//     US-4.2's overview so the two counters cannot drift apart).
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
//     requirePermission('analytics:view'); the client hook invalidates analytics on every
//     HR mutation so derived metrics stay current.
//  6. LIVE API (needs TMJ_CHECK_EMAIL / TMJ_CHECK_PASSWORD, a seeded HR Manager):
//     the roster embed (deployment + company join), the employee_compliance
//     view and the logs CRUD filter parse against the live PostgREST API; anon
//     reads stay refused.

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
// Urgent alerts read the same employee_compliance view as the US-4.2 overview so the two dashboard
// counters agree, and the rules are not re-implemented in the server (TMJ-060).
assert.ok(
  analyticsBlock.includes('fetchEmployeeCompliance') && /requirements\.expired > 0 \|\| requirements\.expiring_soon > 0/.test(analyticsBlock),
  'urgent_alerts does not read the employee_compliance view — it would drift from the US-4.2 overview counter'
)
assert.ok(!analyticsBlock.includes('summarizeRequirements'), 'analytics re-implements the compliance rules in the server instead of reading the view')
assert.ok(!analyticsBlock.includes('employee_requirements('), 'analytics roster still embeds raw requirement rows instead of reading the view')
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
assert.ok(analyticsRouteLine.includes("requirePermission('analytics:view')"), "analytics route is not behind requirePermission('analytics:view')")
// Client: hook exists and every HR mutation invalidates the analytics key.
assert.ok(useHrRecords.includes('HR_ANALYTICS_QUERY_KEY'), 'analytics query key constant missing')
// Archive/restore invalidate through the shared invalidateWorkerViews helper, so a hook counts if it
// references the key directly OR calls that helper — and the helper itself must invalidate analytics.
const sharedInvalidator = useHrRecords.split('function invalidateWorkerViews')[1]?.split('\n}\n')[0] ?? ''
assert.ok(sharedInvalidator.includes('HR_ANALYTICS_QUERY_KEY'), 'invalidateWorkerViews does not invalidate the analytics dashboard')
for (const hook of ['useCreateHrRecord', 'useUpdateHrRecord', 'useArchiveHrRecord', 'useRestoreHrRecord', 'useUpdateHrRequirement']) {
  const hookBody = useHrRecords.split(`export function ${hook}`)[1]?.split('export function')[0] ?? ''
  assert.ok(
    hookBody.includes('HR_ANALYTICS_QUERY_KEY') || hookBody.includes('invalidateWorkerViews('),
    `${hook} does not invalidate the analytics dashboard`
  )
}
assert.ok(hrApi.includes('fetchAnalyticsDashboard') && hrApi.includes('/employees/analytics'), 'client API function for the analytics endpoint missing')
console.log('5. analytics route HR-guarded (before /employees/:id); mutations invalidate the dashboard OK')

// --- 6. LIVE API validation ---------------------------------------------------------
// Anonymous reads are closed by RLS, so the positive probes need a signed-in HR Manager
// (TMJ_CHECK_EMAIL / TMJ_CHECK_PASSWORD, e.g. the seeded demo account); the anonymous client stays for
// the "must be refused" probes. Credentials come from the environment, never from this file.
if (!process.env.TMJ_CHECK_EMAIL || !process.env.TMJ_CHECK_PASSWORD) {
  console.log('LIVE CHECKS SKIPPED: set TMJ_CHECK_EMAIL and TMJ_CHECK_PASSWORD (a seeded HR Manager demo account) to run them')
  console.log('check-analytics-dashboard: STATIC CHECKS PASSED (live checks skipped)')
  process.exit(0)
}
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
const anon = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const signedIn = await sb.auth.signInWithPassword({ email: process.env.TMJ_CHECK_EMAIL, password: process.env.TMJ_CHECK_PASSWORD })
assert.equal(signedIn.error, null, 'live check sign-in failed: ' + (signedIn.error?.message ?? ''))

// 6a. The roster embed the analytics query uses (profiles + deployment +
//     company join) must parse against the live API.
const shapeProbe = await sb.from('employees').select(
  'id, employee_no, created_at, archived_at, ' +
  'profiles!profile_id!inner(status, first_name, middle_name, last_name), ' +
  'deployment(id, department, company_id, company:client_companies(company_name), contract_end, status, created_at)'
).limit(1)
assert.equal(shapeProbe.error, null, 'analytics roster embed rejected: ' + (shapeProbe.error?.message ?? ''))
console.log('6a. analytics roster embed valid OK')

// 6a2. The compliance view the urgent-alerts counter reads (TMJ-060) parses and covers the roster.
const viewProbe = await sb.from('employee_compliance').select('employee_id, total, verified, submitted, missing, expired, expiring_soon, compliance_status').range(0, 4999)
assert.equal(viewProbe.error, null, 'employee_compliance view rejected: ' + (viewProbe.error?.message ?? ''))
const rosterCount = await sb.from('employees').select('id', { count: 'exact', head: true })
assert.equal(viewProbe.data.length, rosterCount.count, 'employee_compliance does not cover every readable employee')
console.log('6a2. employee_compliance view valid and covers the roster OK')

// 6b. The logs CRUD filter parses (in() over the audit_action enum).
const logsProbe = await sb.from('logs').select('id, profile_id, module, action, old_values, new_values, ip_address, created_at').in('action', ['Create', 'Update', 'Delete']).limit(1)
assert.equal(logsProbe.error, null, 'logs CRUD filter rejected: ' + (logsProbe.error?.message ?? ''))
console.log('6b. logs CRUD filter (in over audit_action) valid OK')

// 6c. Anon reads expose nothing — analytics can only be reached with an HR-role Bearer token
//     (no table grant: 42501, or RLS filters SELECT rows to an empty set).
for (const table of ['employees', 'logs', 'employee_compliance']) {
  const probe = await anon.from(table).select('*').limit(1)
  const closed = probe.error ? probe.error.code === '42501' : (probe.data?.length ?? -1) === 0
  assert.ok(closed, 'anon token can read ' + table + ' — exposure: ' + (probe.error?.message ?? (probe.data?.length + ' rows')))
}
console.log('6c. anon analytics reads expose nothing OK (RLS)')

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