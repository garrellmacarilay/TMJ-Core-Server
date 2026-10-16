// Programmatic validation of US-4.4 Persistent Compliance Alerts for Management.
// Run: node scripts/check-compliance-alerts.mjs (from server/)
// Follows the check-compliance-monitoring.mjs house style: a source-scan +
// live-API assertion program, run with tsx, cleaned up afterwards.
//
// Covers:
//  1. AC1 — detect documents expiring within 14-30 days: the alerts endpoint
//     derives the critical-expiring band ([today+14, today+30)) from
//     `employee_requirements.expiration_date` and itemizes each document as
//     an alert with worker, requirement name, expiration date, and days
//     remaining. Expired documents are excluded (they are lapsed, not
//     "critical expiring").
//  2. AC2 — persistent alert badges on the dashboard until resolved: alerts
//     are DERIVED ON READ (no stored alert table — the `compliance_status`
//     trigger design stays an open issue), so an alert remains active exactly
//     as long as the underlying requirement is unresolved; the requirement
//     mutation invalidates the alerts query so resolving a document drops its
//     badge automatically. The dashboard renders the itemized badges.
//  3. AC3 — escalation tracking: the client persists a first-seen timestamp
//     per alert key (localStorage) and flags alerts that are still present on
//     a later fetch as `escalated`, counting them in `escalated_count`.
//  4. RBAC: the new route is guarded by requireRole(hrRoles), and every value
//     flows from `employee_requirements` via RLS — no client-supplied alert
//     state is trusted.
//  5. LIVE API: the query shapes used (employee_requirements with the
//     requirement-name embed, the employees roster embed) parse against the
//     live PostgREST API; anon reads stay RLS-rejected (zero rows).

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert'

const root = process.cwd()

// --- 1. AC1: 14–30 day critical-expiring band detection ---------------------
const workerService = readFileSync(join(root, 'src/modules/employees/services/worker.service.ts'), 'utf8')
const hrController = readFileSync(join(root, 'src/modules/employees/controllers/hr.controller.ts'), 'utf8')
const workerRoutes = readFileSync(join(root, 'src/modules/employees/routes/worker.routes.ts'), 'utf8')

const alertsBlock = workerService.split('async getComplianceAlerts')[1]?.split('async getDeploymentRecord')[0] ?? ''
assert.ok(alertsBlock.length > 0, 'getComplianceAlerts not found in worker.service.ts')
assert.ok(alertsBlock.includes('windowStart'), 'alerts window floor not built')
assert.ok(alertsBlock.includes('windowEnd'), 'alerts window ceiling not built')
assert.ok(alertsBlock.includes('getDate() + 14'), 'the 14-day floor of the window is not set')
assert.ok(alertsBlock.includes('getDate() + 30'), 'the 30-day ceiling of the window is not set')
assert.ok(alertsBlock.includes('exp < today'), 'alerts do not exclude already-expired documents')
assert.ok(alertsBlock.includes('exp < windowStart || exp >= windowEnd'), 'the critical-expiring band test is missing')
assert.ok(alertsBlock.includes('days_remaining'), 'alerts do not compute days_remaining')
assert.ok(alertsBlock.includes('requirement_name'), 'alerts are not itemized with the requirement name')
console.log('1. 14–30 day critical-expiring detection + itemized alerts OK')

// The route + controller are wired.
assert.ok(hrController.includes('complianceAlerts'), 'hr.controller.ts does not expose the compliance alerts handler')
assert.ok(workerRoutes.includes("workerRouter.get('/employees/compliance/alerts'"), 'compliance alerts route not registered')
// Route order: the literal segment must precede '/employees/:id' (Express
// matches in registration order; '/employees/:id' would swallow it otherwise).
// Compare registration LINES (a comment mentioning '/employees/:id' must not
// satisfy the check).
const alertsRouteLineIdx = workerRoutes.split('\n').findIndex((l) => l.includes("workerRouter.get('/employees/compliance/alerts'"))
const detailRouteLineIdx = workerRoutes.split('\n').findIndex((l) => l.includes("workerRouter.get('/employees/:id'"))
assert.ok(alertsRouteLineIdx !== -1 && detailRouteLineIdx !== -1 && alertsRouteLineIdx < detailRouteLineIdx, 'compliance alerts route registered after /employees/:id — it would 404')
console.log('1b. compliance alerts endpoint wired OK (before /employees/:id)')

// --- 2. AC2: persistent until resolved (derived on read, auto-refresh) ------
// No stored alert table / no compliance_status write — the trigger design is
// an open issue per rules/AGENTS.md; alert state must stay read-derived.
assert.ok(!workerService.includes('compliance_status:'), 'a stored compliance_status value is being written — alert state must stay read-derived')
assert.ok(!alertsBlock.includes('.insert('), 'the alerts endpoint writes rows — alert state must be derived on read')
assert.ok(!alertsBlock.includes('.update('), 'the alerts endpoint mutates rows — alert state must be derived on read')
// The mutation invalidates the alerts query so resolving a document drops the
// badge without a manual refresh.
const useHrRecords = readFileSync(join(root, '../client/src/modules/employees/hooks/useHrRecords.ts'), 'utf8')
assert.ok(useHrRecords.includes('HR_COMPLIANCE_ALERTS_QUERY_KEY'), 'alerts query key constant missing')
assert.ok(/HR_COMPLIANCE_ALERTS_QUERY_KEY/.test(useHrRecords.split('export function useUpdateHrRequirement')[1] ?? ''), 'requirement mutation does not invalidate the compliance alerts')
// The dashboard renders the itemized persistent badges.
const dashboard = readFileSync(join(root, '../client/src/modules/analytics/components/Dashboard.tsx'), 'utf8')
assert.ok(dashboard.includes('useComplianceAlerts'), 'Dashboard does not consume the compliance alerts')
assert.ok(dashboard.includes('days_remaining'), 'Dashboard does not render days remaining on the alert badges')
assert.ok(dashboard.includes('unresolved_count'), 'Dashboard does not render the unresolved count')
console.log('2. persistent alerts derived on read; dashboard badges auto-refresh OK')

// --- 3. AC3: escalation tracking ---------------------------------------------
// The client persists a first-seen timestamp per alert key and flags alerts
// that remain unresolved past the escalation threshold (24h) as escalated.
assert.ok(useHrRecords.includes('ESCALATION_HISTORY_KEY'), 'escalation history persistence key missing')
assert.ok(useHrRecords.includes('localStorage'), 'escalation history is not persisted across reloads')
assert.ok(useHrRecords.includes('ESCALATION_THRESHOLD_MS'), 'escalation threshold not defined — the flag must age before it fires')
assert.ok(useHrRecords.includes('escalated'), 'escalated flag is not reconciled')
assert.ok(useHrRecords.includes('escalated_count'), 'escalated count is not computed')
assert.ok(dashboard.includes('ESCALATED'), 'Dashboard does not render the escalated badge')
assert.ok(dashboard.includes('escalated_count'), 'Dashboard does not render the escalated count')
console.log('3. escalation tracking (persisted first-seen history → 24h escalated flag) OK')

// --- 4. RBAC: the new route is HR-role guarded --------------------------------
const alertsRouteLine = workerRoutes.split('\n').find((l) => l.includes('/employees/compliance/alerts')) ?? ''
assert.ok(alertsRouteLine.includes('requireRole(hrRoles)'), 'compliance alerts route is not behind requireRole(hrRoles)')
console.log('4. compliance alerts route is HR-role guarded OK')

// --- 5. LIVE API validation --------------------------------------------------
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)

// 5a. The raw requirement columns + embed the alerts query uses (requirement
//     name via requirements!inner) must parse against the live API.
const shapeProbe = await sb.from('employees').select(
  'id, profile_id, employee_no, employment_status, created_at, updated_at, ' +
  'profiles!inner(first_name, middle_name, last_name, status), ' +
  'deployment!left(id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at), ' +
  'employee_requirements(id, requirement_id, status, issue_date, expiration_date, requirement:requirements!inner(name))'
).limit(1)
assert.equal(shapeProbe.error, null, 'alerts roster embed rejected: ' + (shapeProbe.error?.message ?? ''))
console.log('5a. alerts roster embed (requirement-name join) valid OK')

// 5b. Anon reads expose nothing — the alerts can only be reached with an
//     HR-role Bearer token (RLS filters SELECT rows to an empty set).
const anonProbe = await sb.from('employee_requirements').select('id, expiration_date')
assert.equal(anonProbe.error, null, 'employee_requirements anon probe errored unexpectedly: ' + (anonProbe.error?.message ?? ''))
assert.equal(anonProbe.data?.length ?? -1, 0, 'anon token can read employee_requirements rows — RLS exposure')
console.log('5b. anon alerts read exposes zero rows OK (RLS)')

console.log('LIVE CHECKS PASSED')
`

const srcDir = join(root, 'src')
const tmpFile = join(srcDir, 'check-compliance-alerts.tmp.mts')
writeFileSync(tmpFile, prog)
try {
  execSync('npx tsx --env-file=.env src/check-compliance-alerts.tmp.mts', {
    stdio: 'inherit',
    cwd: root,
  })
} catch (err) {
  unlinkSync(tmpFile)
  throw err
}
unlinkSync(tmpFile)
console.log('check-compliance-alerts: ALL CHECKS PASSED')