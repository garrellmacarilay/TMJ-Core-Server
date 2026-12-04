// Programmatic validation of US-4.2 Automated Enterprise Compliance Monitoring.
// Run: node scripts/check-compliance-monitoring.mjs (from server/)
// Source-scan + live-API assertion program, run with tsx, cleaned up afterwards.
//
// Since TMJ-060 (decided by Gar 2026-12-04) the compliance rules live in ONE place, the database:
// `derive_compliance()` + the `employee_compliance` view (migration 20261204061305). The server reads
// that view and no longer re-implements the rules.
//
// Covers:
//  1. AC1 — submitted vs missing requirements across all workers: the database function derives
//     `submitted` in addition to verified/missing, and the overview endpoint rolls those counts up
//     enterprise-wide from the per-worker rows.
//  2. AC2 — expired documents and upcoming lapses: `expiring_soon` counts documents whose
//     expiration_date falls within the 30-day window and are not yet Expired; the overview adds an
//     urgent_alerts rollup and the dashboard highlights them.
//  3. AC3 — badges computed automatically: the badge is DERIVED ON READ in the database, never stored
//     (no compliance_status column or trigger), and the requirement-status mutation invalidates the
//     overview query so the UI refetches the new badges automatically.
//  4. RBAC: the overview route is guarded by requirePermission('workers:manage'), and every value
//     flows from `employee_requirements` via RLS (the view is security_invoker).
//  5. LIVE API (needs TMJ_CHECK_EMAIL / TMJ_CHECK_PASSWORD, a seeded HR Manager): the view parses and
//     its rows satisfy the badge invariants; the list embed parses; anon reads stay refused.

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert'

const root = process.cwd()

const workerService = readFileSync(join(root, 'src/modules/employees/services/worker.service.ts'), 'utf8')
const hrController = readFileSync(join(root, 'src/modules/employees/controllers/hr.controller.ts'), 'utf8')
const workerRoutes = readFileSync(join(root, 'src/modules/employees/routes/worker.routes.ts'), 'utf8')
const complianceSql = readFileSync(join(root, 'supabase/migrations/20261204061305_tmj_060_employee_compliance_view.sql'), 'utf8')

// --- 1. AC1: submitted vs missing, computed across all workers --------------
// The single copy of the rules is the SQL function.
assert.ok(complianceSql.includes('create or replace function public.derive_compliance'), 'derive_compliance function not found in the TMJ-060 migration')
assert.ok(complianceSql.includes("count(*) filter (where s = 'Submitted')"), 'rules do not count Submitted requirements')
assert.ok(complianceSql.includes("count(*) filter (where s = 'Verified')"), 'rules do not count Verified requirements')
assert.ok(complianceSql.includes("count(*) filter (where s = 'Expired')"), 'rules do not count Expired requirements')
assert.ok(/greatest\(0,\s*a\.total\s*-\s*a\.verified\s*-\s*a\.submitted\s*-\s*a\.expired\)\s+as missing/.test(complianceSql), 'missing is not derived as total - verified - submitted - expired')
// The server must not carry a second copy of the rules.
assert.ok(!workerService.includes('summarizeRequirements'), 'worker.service.ts still has the TypeScript copy of the compliance summary rules')
assert.ok(!workerService.includes('deriveComplianceBadge'), 'worker.service.ts still has the TypeScript copy of the compliance badge rules')
assert.ok(workerService.includes('fetchEmployeeCompliance'), 'worker.service.ts does not read compliance from the employee_compliance view')
console.log('1. submitted vs missing counts derived once, in the database OK')

// The overview endpoint folds the per-worker rows into an enterprise rollup.
const overviewBlock = workerService.split('async getComplianceOverview')[1]?.split('/*')[0] ?? ''
assert.ok(overviewBlock.length > 0, 'getComplianceOverview not found in worker.service.ts')
for (const field of ['submitted_total', 'missing_total', 'expired_total', 'expiring_soon_total']) {
  assert.ok(overviewBlock.includes(`${field} +=`), `overview does not roll up ${field}`)
}
// urgent_alerts counts workers (not documents), so it's an increment on a
// worker with any expired or expiring-soon document.
assert.ok(/urgent_alerts\+\+/.test(overviewBlock) && /expired > 0 \|\| s\.expiring_soon > 0/.test(overviewBlock), 'overview does not roll up urgent_alerts')
assert.ok(hrController.includes('complianceOverview'), 'hr.controller.ts does not expose the compliance overview handler')
assert.ok(workerRoutes.includes("workerRouter.get('/employees/compliance/overview'"), 'compliance overview route not registered')
console.log('1b. enterprise-wide rollup endpoint wired OK')

// --- 2. AC2: expired documents and upcoming lapses --------------------------
// The 30-day lapse window: expiration_date within [today, today+30] and the row not yet Expired.
// A row already past its date but not yet marked Expired counts as lapsed for alerting.
assert.ok(complianceSql.includes('e >= p_today and e <= p_today + 30'), 'lapse window is not [today, today + 30]')
assert.ok(complianceSql.includes("s <> 'Expired' and e >= p_today"), 'expiring_soon does not exclude already-Expired rows')
assert.ok(complianceSql.includes("s <> 'Expired' and e < p_today"), 'rows past their expiration_date are not treated as lapsed')
console.log('2. expired + upcoming-lapse (30-day window) detection OK')

// --- 3. AC3: badges computed automatically, never stored --------------------
// The badge is a pure derivation — no write path sets it and no stored compliance_status column or
// trigger exists (TMJ-060: computed in the database on read).
for (const badge of ["'Failed'", "'At Risk'", "'Pending'", "'Compliant'"]) {
  assert.ok(complianceSql.includes(`then ${badge}`) || complianceSql.includes(`else ${badge}`), `badge ${badge} is not produced by derive_compliance`)
}
assert.ok(!/add column[^;]*compliance_status/i.test(complianceSql), 'a stored compliance_status column is being added — the status must stay computed on read')
assert.ok(!/create trigger/i.test(complianceSql), 'a trigger is being added for compliance_status — the status must stay computed on read')
assert.ok(!workerService.includes('compliance_status:'), 'a stored compliance_status value is being written — the status must stay computed on read')
assert.ok(!/from\('employee_requirements'\)[\s\S]{0,120}\.update\(/.test(workerService.split('async updateRequirementStatus')[0] ?? ''), 'unexpected employee_requirements write outside updateRequirementStatus')
// The UI renders the server-derived badge and invalidates the overview on
// requirement mutation so the dashboard refetches automatically.
const dashboard = readFileSync(join(root, '../client/src/modules/analytics/components/Dashboard.tsx'), 'utf8')
const useHrRecords = readFileSync(join(root, '../client/src/modules/employees/hooks/useHrRecords.ts'), 'utf8')
const deploymentRecords = readFileSync(join(root, '../client/src/modules/analytics/components/DeploymentRecords.tsx'), 'utf8')
assert.ok(dashboard.includes('useComplianceOverview'), 'Dashboard does not consume the compliance overview')
assert.ok(!/const renewals = \[\s*\n\s*\['Juan Dela Cruz'/.test(dashboard), 'Dashboard still hardcodes the placeholder renewals array')
assert.ok(!/const history = \[\s*\n\s*\['Maria Santos validated/.test(dashboard), 'Dashboard still hardcodes the placeholder history array')
assert.ok(useHrRecords.includes('HR_COMPLIANCE_QUERY_KEY'), 'overview query key constant missing')
assert.ok(/HR_COMPLIANCE_QUERY_KEY/.test(useHrRecords.split('export function useUpdateHrRequirement')[1] ?? ''), 'requirement mutation does not invalidate the compliance overview')
assert.ok(deploymentRecords.includes('record.compliance'), 'DeploymentRecords does not render the server-derived badge')
console.log('3. badges derived on read in the database; UI auto-refreshes via query invalidation OK')

// --- 4. RBAC: the overview route is permission-guarded -----------------------
// The overview route must sit behind requirePermission('workers:manage') like every other
// /employees route; the badge flows only from RLS-scoped reads (the view is security_invoker).
const overviewRouteLine = workerRoutes.split('\n').find((l) => l.includes('/employees/compliance/overview')) ?? ''
assert.ok(overviewRouteLine.includes("requirePermission('workers:manage')"), "compliance overview route is not behind requirePermission('workers:manage')")
assert.ok(complianceSql.includes('security_invoker = true'), 'employee_compliance is not security_invoker — it would bypass RLS')
console.log('4. compliance overview is permission-guarded; view runs under the caller RLS OK')

// --- 5. LIVE API validation --------------------------------------------------
// Anonymous reads are closed by RLS, so the positive probes need a signed-in HR Manager
// (TMJ_CHECK_EMAIL / TMJ_CHECK_PASSWORD, e.g. the seeded demo account); the anonymous client stays for
// the "must be refused" probes. Credentials come from the environment, never from this file.
if (!process.env.TMJ_CHECK_EMAIL || !process.env.TMJ_CHECK_PASSWORD) {
  console.log('LIVE CHECKS SKIPPED: set TMJ_CHECK_EMAIL and TMJ_CHECK_PASSWORD (a seeded HR Manager demo account) to run them')
  console.log('check-compliance-monitoring: STATIC CHECKS PASSED (live checks skipped)')
  process.exit(0)
}
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
const anon = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const signedIn = await sb.auth.signInWithPassword({ email: process.env.TMJ_CHECK_EMAIL, password: process.env.TMJ_CHECK_PASSWORD })
assert.equal(signedIn.error, null, 'live check sign-in failed: ' + (signedIn.error?.message ?? ''))

// 5a. The view the badge comes from parses, and every row satisfies the badge invariants.
const view = await sb.from('employee_compliance')
  .select('employee_id, total, verified, submitted, missing, expired, expiring_soon, compliance_status')
  .range(0, 4999)
assert.equal(view.error, null, 'employee_compliance view rejected: ' + (view.error?.message ?? ''))
const BADGES = ['Compliant', 'Pending', 'At Risk', 'Failed']
for (const r of view.data) {
  assert.ok(BADGES.includes(r.compliance_status), 'unknown badge ' + r.compliance_status)
  assert.ok(r.missing >= 0 && r.total >= 0, 'negative count for ' + r.employee_id)
  if (r.expired > 0) assert.equal(r.compliance_status, 'Failed', 'expired > 0 must be Failed: ' + r.employee_id)
  else if (r.expiring_soon > 0) assert.equal(r.compliance_status, 'At Risk', 'expiring_soon > 0 must be At Risk: ' + r.employee_id)
  else if (r.missing > 0 || r.submitted > 0) assert.equal(r.compliance_status, 'Pending', 'missing/submitted must be Pending: ' + r.employee_id)
  else assert.equal(r.compliance_status, 'Compliant', 'a clean checklist must be Compliant: ' + r.employee_id)
}
console.log('5a. employee_compliance view valid; badge invariants hold for ' + view.data.length + ' workers OK')

// 5b. Status filter grammar on the source table.
const statusProbe = await sb.from('employee_requirements').select('id').eq('status', 'Expired').limit(1)
assert.equal(statusProbe.error, null, 'employee_requirements status filter rejected: ' + (statusProbe.error?.message ?? ''))
console.log('5b. status=Expired filter valid OK')

// 5c. The list embed the overview reuses: employees -> profiles + deployment + company (the same shape
//     listDeploymentRecords sends; requirement rows now come from the view, not an embed).
const embedProbe = await sb.from('employees').select(
  'id, profile_id, employee_no, employment_status, created_at, updated_at, ' +
  'profiles!profile_id!inner(first_name, middle_name, last_name, status), ' +
  'deployment!left(id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at)'
).limit(1)
assert.equal(embedProbe.error, null, 'overview embed rejected: ' + (embedProbe.error?.message ?? ''))
console.log('5c. overview embed shape valid OK')

// 5d. Anon reads expose nothing — the badges can only be reached with an HR-role Bearer token
//     (no table grant: 42501, or RLS filters SELECT rows to an empty set).
for (const table of ['employee_requirements', 'employees', 'employee_compliance']) {
  const probe = await anon.from(table).select('*').limit(1)
  const closed = probe.error ? probe.error.code === '42501' : (probe.data?.length ?? -1) === 0
  assert.ok(closed, 'anon token can read ' + table + ' — exposure: ' + (probe.error?.message ?? (probe.data?.length + ' rows')))
}
console.log('5d. anon compliance read exposes nothing OK (RLS)')

console.log('LIVE CHECKS PASSED')
`

const srcDir = join(root, 'src')
const tmpFile = join(srcDir, 'check-compliance-monitoring.tmp.mts')
writeFileSync(tmpFile, prog)
try {
  execSync('npx tsx --env-file=.env src/check-compliance-monitoring.tmp.mts', {
    stdio: 'inherit',
    cwd: root,
  })
} catch (err) {
  unlinkSync(tmpFile)
  throw err
}
unlinkSync(tmpFile)
console.log('check-compliance-monitoring: ALL CHECKS PASSED')
