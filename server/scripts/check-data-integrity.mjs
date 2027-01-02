// Programmatic validation of US-3.11 Data Integrity & Record Immutability.
// Run: node scripts/check-data-integrity.mjs (from server/)
// Follows the check-master-list.mjs house style: a source-scan + live-API
// assertion program, run with tsx, cleaned up afterwards.
//
// Covers:
//  1. No hard deletes: source scan proves the employees module never calls
//     .delete() on worker tables; archive is a soft-update (employees.archived_at).
//  2. Audit writes are attributed: every writeAuditLog call site passes the
//     caller's access token (RLS-enforced insert — verified live: anon
//     inserts are rejected 42501).
//  3. The audit-trail filter shape parses against the LIVE PostgREST API
//     (the previous and(new_values->'employee_id',eq.…). form failed
//     PGRST100, silently emptying the Audit Log panel).
//  4. Soft-update scoping: updateDeploymentRecord updates only the latest
//     deployment row so historical assignments keep their before/after trail.

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert'

const root = process.cwd()

// --- 1. Source scan: no hard delete of worker records -----------------------
const workerService = readFileSync(join(root, 'src/modules/employees/services/worker.service.ts'), 'utf8')
const hrController = readFileSync(join(root, 'src/modules/employees/controllers/hr.controller.ts'), 'utf8')

assert.ok(!/from\('employees'\)[\s\S]{0,80}\.delete\(/.test(workerService), 'employees hard delete found in worker.service.ts')
assert.ok(!/from\('deployment'\)[\s\S]{0,80}\.delete\(/.test(workerService), 'deployment hard delete found in worker.service.ts')
assert.ok(!/\.delete\(/.test(hrController), 'delete call found in hr.controller.ts')
// The archive path must be the soft-delete (employees.archived_at), not a DELETE.
assert.ok(workerService.includes('update({ archived_at: archivedAt,'), 'archive does not set employees.archived_at')
// The create-flow rollback must NOT hard-delete the just-created employee.
const createBlock = workerService.split('async createDeploymentRecord')[1]?.split('async updateDeploymentRecord')[0] ?? ''
assert.ok(!createBlock.includes('.delete('), 'create flow still hard-deletes on rollback')
// SCRUM-27: the only profile in scope is the acting HR user, so a failed create must not write to profiles.
assert.ok(!createBlock.includes("from('profiles')"), 'create flow writes to the acting HR user profile')
console.log('1. no hard deletes of worker records (source scan) OK')

// --- 2. Every mutating HR route attributes its audit write ------------------
const auditWriteBlocks = hrController.split('await writeAuditLog(').slice(1)
assert.equal(auditWriteBlocks.length, 3, 'expected exactly 3 audit writes in hr.controller.ts')
for (const block of auditWriteBlocks) {
  assert.ok(/accessToken:\s*req\.accessToken/.test(block), 'audit write missing accessToken — a failed audit would no longer block the mutation')
}
console.log('2. HR audit writes run under the caller token OK (3/3)')

// Applicant module: every audit write (HR update/decide, document reject/replace, and the applicant
// self-service submit) carries its caller's token. The count is a floor, not an exact pin: new audited
// actions are welcome, an untokened one is not (the per-block check below enforces that).
const applicantService = readFileSync(join(root, 'src/modules/applicants/services/applicant.service.ts'), 'utf8')
const applicantBlocks = applicantService.split('await writeAuditLog(').slice(1)
assert.ok(applicantBlocks.length >= 3, `expected at least 3 audit writes in applicant.service.ts, found ${applicantBlocks.length}`)
for (const block of applicantBlocks) {
  assert.ok(/\baccessToken\b/.test(block.split('})')[0]), 'applicant audit write missing accessToken — a failed audit would no longer block the mutation')
}
console.log(`2b. applicant audit writes run under the caller token OK (${applicantBlocks.length}/${applicantBlocks.length})`)

// --- 3. Shared writeAuditLog: token path fatal, no-token path best-effort ---
const auditUtil = readFileSync(join(root, 'src/shared/utils/audit.ts'), 'utf8')
assert.ok(auditUtil.includes('accessToken?: string'), 'writeAuditLog does not accept an accessToken')
// Audit rows are appended by the server's service-role client, so browser users cannot fabricate them
// through the Data API; the authenticated route supplies the actor.
assert.ok(auditUtil.includes('SUPABASE_SERVICE_ROLE_KEY'), 'writeAuditLog does not append through the service role')
assert.ok(/if \(error && params\.accessToken\) \{\s*throw new Error/.test(auditUtil), 'token-path audit failure must be fatal (audit is the AC)')
assert.ok(/if \(params\.accessToken\) throw new Error/.test(auditUtil), 'a missing audit store must also be fatal on the token path')
assert.ok(/if \(error\) \{\s*console\.error\('\[audit\] failed to write log'/.test(auditUtil), 'the no-token path must stay best-effort')
console.log('3. writeAuditLog token path is fatal-fail OK')

// --- 4. Soft-update scoping on the deployment history -----------------------
const updateBlock = workerService.split('async updateDeploymentRecord')[1]?.split('async archiveDeploymentRecord')[0] ?? ''
assert.ok(updateBlock.includes("order('created_at', { ascending: false })"), 'update does not resolve the latest deployment row')
assert.ok(/\.eq\('id',/.test(updateBlock), 'update is not scoped to a single deployment row id')
// The broad employee_id-scoped update must be gone.
assert.ok(!/from\('deployment'\)[\s\S]{0,200}update\(deploymentUpdates\)[\s\S]{0,40}eq\('employee_id', employeeId\)/.test(workerService), 'updateDeploymentRecord still overwrites ALL deployment rows')
console.log('4. deployment soft-update scoped to the latest row OK')

// --- 5. Audit-trail read filter uses the live-verified syntax ---------------
const detailBlock = workerService.split('async getDeploymentRecord')[1]?.split('/** Reference data')[0] ?? ''
assert.ok(detailBlock.includes("new_values->>employee_id.eq."), 'audit filter does not use the ->> text-extraction form')
assert.ok(detailBlock.includes('old_values->>employee_id.eq.'), 'audit filter misses old_values')
assert.ok(!/\bor\(`and\(/.test(detailBlock), 'the PGRST100-broken and(->…) filter form is still present in a query')
assert.ok(detailBlock.includes('Failed to load audit trail'), 'audit read errors are still silently swallowed')
console.log('5. audit-trail read filter fixed + errors surfaced OK')

// --- 6. LIVE API validation of the corrected filter syntax ------------------
// Anonymous reads of logs are closed by RLS, so the filter probe needs a signed-in HR user
// (TMJ_CHECK_EMAIL / TMJ_CHECK_PASSWORD, e.g. the seeded HR Manager demo account); the anonymous client
// stays for the "must be refused" probe. Credentials come from the environment, never from this file.
if (!process.env.TMJ_CHECK_EMAIL || !process.env.TMJ_CHECK_PASSWORD) {
  console.log('LIVE CHECKS SKIPPED: set TMJ_CHECK_EMAIL and TMJ_CHECK_PASSWORD (a seeded HR Manager demo account) to run them')
  console.log('check-data-integrity: STATIC CHECKS PASSED (live checks skipped)')
  process.exit(0)
}
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
const anon = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const signedIn = await sb.auth.signInWithPassword({ email: process.env.TMJ_CHECK_EMAIL, password: process.env.TMJ_CHECK_PASSWORD })
assert.equal(signedIn.error, null, 'live check sign-in failed: ' + (signedIn.error?.message ?? ''))
const uuid = '00000000-0000-0000-0000-000000000000'

// The exact filter getDeploymentRecord now issues — must parse (PGRST100 =
// broken grammar; an empty result with no error = shape valid).
const q1 = await sb.from('logs').select('id')
  .or('new_values->>employee_id.eq.' + uuid + ',old_values->>employee_id.eq.' + uuid)
  .order('created_at', { ascending: false })
  .limit(50)
assert.equal(q1.error, null, 'audit filter rejected by live API: ' + (q1.error?.message ?? ''))
console.log('6a. audit-trail or(->>) filter valid against live API OK')

// Anonymous mutation probe: must be rejected (no grant / RLS), proving a browser client cannot fabricate
// audit rows; the app's audit writes go through the server.
const q2 = await anon.from('logs').insert({ profile_id: null, module: 'probe', action: 'Update' })
assert.ok(q2.error, 'anon logs insert unexpectedly accepted')
assert.equal(q2.error.code, '42501', 'unexpected rejection code: ' + q2.error.code)
console.log('6b. anon audit insert RLS-rejected OK (42501)')

console.log('LIVE CHECKS PASSED')
`

const srcDir = join(root, 'src')
const tmpFile = join(srcDir, 'check-data-integrity.tmp.mts')
writeFileSync(tmpFile, prog)
try {
  execSync('npx tsx --env-file=.env src/check-data-integrity.tmp.mts', {
    stdio: 'inherit',
    cwd: root,
  })
} catch (err) {
  unlinkSync(tmpFile)
  throw err
}
unlinkSync(tmpFile)
console.log('check-data-integrity: ALL CHECKS PASSED')