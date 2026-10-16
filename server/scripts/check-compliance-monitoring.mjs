// Programmatic validation of US-4.2 Automated Enterprise Compliance Monitoring.
// Run: node scripts/check-compliance-monitoring.mjs (from server/)
// Follows the check-admin-login.mjs house style: a source-scan + live-API
// assertion program, run with tsx, cleaned up afterwards.
//
// Covers:
//  1. AC1 — submitted vs missing requirements across all workers: the
//     requirement summary derives `submitted` in addition to verified/
//     missing, and the overview endpoint rolls those counts up enterprise-
//     wide from `employee_requirements`.
//  2. AC2 — expired documents and upcoming lapses: `expiring_soon` counts
//     documents whose expiration_date falls within the 30-day window and
//     are not yet Expired; the overview adds an urgent_alerts rollup and
//     the dashboard highlights them (Upcoming Renewals + Urgent Alerts).
//  3. AC3 — badges computed automatically: the badge is DERIVED ON READ
//     (a pure function of the requirement rows), never stored — the
//     `compliance_status` trigger design stays an open issue — and the
//     requirement-status mutation invalidates the overview query so the
//     UI refetches the new badges automatically.
//  4. RBAC: the new route is guarded by requireRole(hrRoles), and every
//     value flows from `employee_requirements` via RLS — no client-supplied
//     compliance state is trusted.
//  5. LIVE API: the query shapes used (employee_requirements status +
//     expiration_date columns, the overview embed) parse against the live
//     PostgREST API; anon reads stay RLS-rejected.

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert'

const root = process.cwd()

// --- 1. AC1: submitted vs missing, computed across all workers --------------
const workerService = readFileSync(join(root, 'src/modules/employees/services/worker.service.ts'), 'utf8')
const hrController = readFileSync(join(root, 'src/modules/employees/controllers/hr.controller.ts'), 'utf8')
const workerRoutes = readFileSync(join(root, 'src/modules/employees/routes/worker.routes.ts'), 'utf8')

const summarizeBlock = workerService.split('export function summarizeRequirements')[1]?.split('export function deriveComplianceBadge')[0] ?? ''
assert.ok(summarizeBlock.length > 0, 'summarizeRequirements helper not found in worker.service.ts')
assert.ok(summarizeBlock.includes("status === 'Submitted'"), 'summary does not count Submitted requirements')
assert.ok(summarizeBlock.includes("status === 'Verified'"), 'summary does not count Verified requirements')
assert.ok(summarizeBlock.includes("status === 'Expired'"), 'summary does not count Expired requirements')
assert.ok(/missing\s*=\s*Math\.max\(0,\s*total\s*-\s*verified\s*-\s*submitted\s*-\s*expired\)/.test(summarizeBlock), 'missing is not derived as total - verified - submitted - expired')
console.log('1. submitted vs missing counts derived from employee_requirements OK')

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
// The 30-day lapse window: expiration_date within [today, today+30] and the
// row not yet Expired. A row already past its date but not yet marked
// Expired counts as lapsed for alerting.
assert.ok(summarizeBlock.includes('lapseWindowEnd'), 'summary does not build the lapse window')
assert.ok(summarizeBlock.includes('setDate(lapseWindowEnd.getDate() + 30)'), 'lapse window is not 30 days')
assert.ok(summarizeBlock.includes("status !== 'Expired' && r.expiration_date"), 'expiring_soon does not exclude already-Expired rows')
assert.ok(summarizeBlock.includes('expDate < today'), 'rows past their expiration_date are not treated as lapsed')
console.log('2. expired + upcoming-lapse (30-day window) detection OK')

// --- 3. AC3: badges computed automatically, never stored --------------------
// The badge is a pure derivation — no write path sets it, and no
// `compliance_status` column/trigger is introduced (the trigger design is an
// OPEN ISSUE per rules/AGENTS.md; this check enforces that discipline).
const deriveBlock = workerService.split('export function deriveComplianceBadge')[1]?.split('\n}\n')[0] ?? ''
assert.ok(deriveBlock.length > 0, 'deriveComplianceBadge helper not found')
assert.ok(deriveBlock.includes("'Failed'"), 'badge does not map lapsed documents to Failed')
assert.ok(deriveBlock.includes("'At Risk'"), 'badge does not map the lapse window to At Risk')
assert.ok(deriveBlock.includes("'Compliant'"), 'badge does not map a fully verified checklist to Compliant')
assert.ok(!workerService.includes('compliance_status:'), 'a stored compliance_status value is being written — the trigger design is an open issue and must stay read-derived')
assert.ok(!/from\('employee_requirements'\)[\s\S]{0,120}\.update\(/.test(workerService.split('export function summarizeRequirements')[0] ?? ''), 'unexpected employee_requirements write outside updateRequirementStatus')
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
console.log('3. badges derived on read; UI auto-refreshes via query invalidation OK')

// --- 4. RBAC: the new route is HR-role guarded -------------------------------
// The overview route must sit behind requireRole(hrRoles) like every other
// /employees route; the badge flows only from RLS-scoped reads.
const overviewRouteLine = workerRoutes.split('\n').find((l) => l.includes('/employees/compliance/overview')) ?? ''
assert.ok(overviewRouteLine.includes('requireRole(hrRoles)'), 'compliance overview route is not behind requireRole(hrRoles)')
console.log('4. compliance overview is HR-role guarded OK')

// --- 5. LIVE API validation --------------------------------------------------
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)

// 5a. The summary source columns exist and are readable by shape probe.
//     (An empty/HR-scoped result is fine — this asserts the query grammar.)
const shapeProbe = await sb.from('employee_requirements')
  .select('id, employee_id, requirement_id, status, issue_date, expiration_date')
  .limit(1)
assert.equal(shapeProbe.error, null, 'employee_requirements summary columns rejected: ' + (shapeProbe.error?.message ?? ''))
console.log('5a. employee_requirements summary column shape valid OK')

// 5b. Status filter grammar the badge logic mirrors (status = Expired).
const statusProbe = await sb.from('employee_requirements').select('id').eq('status', 'Expired').limit(1)
assert.equal(statusProbe.error, null, 'employee_requirements status filter rejected: ' + (statusProbe.error?.message ?? ''))
console.log('5b. status=Expired filter valid OK')

// 5c. The list embed the overview reuses: employees -> profiles + deployment
//     + company + requirements (the same shape listDeploymentRecords sends).
const embedProbe = await sb.from('employees').select(
  'id, profile_id, employee_no, employment_status, created_at, updated_at, ' +
  'profiles!inner(first_name, middle_name, last_name, status), ' +
  'deployment!left(id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at), ' +
  'employee_requirements(id, status, issue_date, expiration_date)'
).limit(1)
assert.equal(embedProbe.error, null, 'overview embed rejected: ' + (embedProbe.error?.message ?? ''))
console.log('5c. overview embed shape valid OK')

// 5d. Anon reads expose nothing — the badges can only be reached with an
//     HR-role Bearer token. RLS filters SELECT rows to an empty set (no
//     error, zero rows — verified live), so assert zero-row exposure.
const anonProbe = await sb.from('employee_requirements').select('id, status')
assert.equal(anonProbe.error, null, 'employee_requirements anon probe errored unexpectedly: ' + (anonProbe.error?.message ?? ''))
assert.equal(anonProbe.data?.length ?? -1, 0, 'anon token can read employee_requirements rows — RLS exposure')
const anonEmpProbe = await sb.from('employees').select('id, employee_no')
assert.equal(anonEmpProbe.error, null, 'employees anon probe errored unexpectedly: ' + (anonEmpProbe.error?.message ?? ''))
assert.equal(anonEmpProbe.data?.length ?? -1, 0, 'anon token can read employees rows — RLS exposure')
console.log('5d. anon compliance read exposes zero rows OK (RLS)')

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