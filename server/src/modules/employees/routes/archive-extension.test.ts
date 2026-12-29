import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { archiveWorkerSchema, contractExtensionSchema } from '../../../shared/utils/zod'

const routes = readFileSync(join(__dirname, 'worker.routes.ts'), 'utf8')
const service = readFileSync(join(__dirname, '../services/worker.service.ts'), 'utf8')
const between = (start: string, end: string) => service.slice(service.indexOf(start), service.indexOf(end, service.indexOf(start)))

test('archive and extension inputs are validated', () => {
  assert.equal(archiveWorkerSchema.safeParse({ reason: '  ' }).success, false)
  assert.equal(archiveWorkerSchema.safeParse({ reason: 'Contract completed' }).success, true)
  assert.equal(contractExtensionSchema.safeParse({ new_contract_end: '2027-02-30', reason: 'Renewal' }).success, false)
  assert.equal(contractExtensionSchema.safeParse({ new_contract_end: '2028-02-29', reason: 'Renewal' }).success, true)
  assert.equal(contractExtensionSchema.safeParse({ new_contract_end: '31/12/2027', reason: 'Renewal' }).success, false)
  assert.equal(contractExtensionSchema.safeParse({ new_contract_end: '2027-12-31', reason: '' }).success, false)
  assert.equal(contractExtensionSchema.safeParse({ new_contract_end: '2027-12-31', reason: 'Client renewal' }).success, true)
})

test('routes use the TMJ-121 permissions', () => {
  assert.match(routes, /patch\('\/employees\/:id\/archive', requirePermission\('workers:archive'\)/)
  assert.match(routes, /patch\('\/employees\/:id\/restore', requirePermission\('workers:archive'\)/)
  assert.match(routes, /post\('\/employees\/:id\/contract-extensions', requirePermission\('contracts:extend'\)/)
  assert.match(routes, /get\('\/employees\/:id\/contract-extensions', requirePermission\('contracts:view'\)/)
})

test('archive is soft, single-row, and does not touch login profiles', () => {
  const archive = between('async archiveDeploymentRecord(', 'async restoreDeploymentRecord(')
  assert.match(archive, /archived_at: archivedAt, archived_by: actingProfileId, archive_reason: reason/)
  assert.match(archive, /\.is\('archived_at', null\)/)
  assert.match(archive, /from\('deployment'\)\.update\(\{ status: 'Ended' \}\)\.eq\('id', latest\.id\)/)
  assert.doesNotMatch(archive, /from\('profiles'\)|\.delete\(|eq\('employee_id', employeeId\)\s*\n?\s*\.update/)
  assert.match(service, /query = archived \? query\.not\('archived_at', 'is', null\) : query\.is\('archived_at', null\)/)
  // Active worker = Active account, not archived, and a current (non-Ended) deployment.
  assert.match(service, /const isActive = profile\?\.status === 'Active' && !row\.archived_at && deployments\.some\(\(d: any\) => d\.status !== 'Ended'\)/)
  assert.match(service, /deployedWorkerIds\.has\(row\.id\) && \(earliestWorkerActivity/)
})

test('employee → profile embeds name the profile_id FK (archived_by adds a second one)', () => {
  // PostgREST rejects ambiguous embeds (PGRST201) once employees has two FKs to profiles.
  assert.doesNotMatch(service, /[^!\w]profiles!inner\(|'\*, profiles\(/)
  assert.equal((service.match(/profiles!profile_id/g) ?? []).length, 7)
})

test('extension validates dates, guards concurrency, and records history', () => {
  const extend = between('async extendContract(', 'async listContractExtensions(')
  assert.match(extend, /newContractEnd <= latest\.contract_end/)
  assert.match(extend, /latest\.status === 'Ended'/)
  assert.match(extend, /\.eq\('contract_end', latest\.contract_end\)/)
  assert.match(extend, /from\('deployment_contract_extensions'\)\.insert\(/)
  assert.match(extend, /if \(historyError\) \{\s*await client\.from\('deployment'\)\.update\(\{ contract_end: latest\.contract_end \}\)/)
  assert.match(extend, /writeAuditLog\(/)
})

test('employee master list shows the newest deployment, not an arbitrary embed row', () => {
  assert.match(service, /const deployment = \[\.\.\.deployments\]\.sort\(\(a, b\) => String\(b\.created_at\)\.localeCompare\(String\(a\.created_at\)\)\)\[0\]/)
})

test('client master list counts distinct workers, not deployment rows', () => {
  assert.match(service, /const active = new Set\(deployments\.filter\(\(d: any\) => d\.status !== 'Ended'\)\.map\(\(d: any\) => d\.employee_id\)\)\.size/)
  assert.match(service, /total_workers: new Set\(deployments\.map\(\(d: any\) => d\.employee_id\)\)\.size/)
})

test('worker dashboard flattens requirement name and category type for the portal', () => {
  const dashboard = between('async getWorkerDashboard(', 'async markNotificationRead(')
  assert.match(dashboard, /requirement_name: r\.requirement\?\.name \|\| ''/)
  assert.match(dashboard, /category: r\.requirement\?\.category\?\.type \|\| null/)
})

test('worker dashboard shows the same current deployment HR acts on', () => {
  const dashboard = between('async getWorkerDashboard(', 'async markNotificationRead(')
  assert.match(dashboard, /from\('deployment'\)[\s\S]*?\.order\('created_at', \{ ascending: false \}\)\s*\.limit\(1\)/)
})

test('worker dashboard returns only the name of the worker\'s own client factory', () => {
  const dashboard = between('async getWorkerDashboard(', 'async markNotificationRead(')
  // The service-role read happens only after the caller-token deployment read, and selects one column.
  assert.ok(dashboard.indexOf(".from('deployment')") < dashboard.indexOf('getSupabaseAdmin()'))
  assert.match(dashboard, /getSupabaseAdmin\(\)\s*\.from\('client_companies'\)\s*\.select\('company_name'\)\s*\.eq\('id', currentDeployment\.company_id\)/)
  assert.match(dashboard, /deployment: currentDeployment as Deployment \| null/)
})

test('recent history is a server-shaped summary: no role receives changed values or IPs, and Owner no profile id', () => {
  const analytics = between('async getAnalyticsDashboard(', '// ---- Roster aggregation')
  assert.match(analytics, /const ownerSummary = callerRole === 'Owner'/)
  assert.match(analytics, /const logsQuery = \(ownerSummary \? getSupabaseAdmin\(\) : client\)\s*\.from\('logs'\)/)
  assert.match(analytics, /old_values: null,/)
  assert.match(analytics, /ip_address: null,/)
  assert.match(analytics, /profile_id: ownerSummary \? null :/)
  assert.match(analytics, /new_values: typeof employeeNo\(log\) === 'string' \? \{ employee_no: employeeNo\(log\) \} : null/)
  const controller = readFileSync(join(__dirname, '../controllers/hr.controller.ts'), 'utf8')
  assert.match(controller, /getAnalyticsDashboard\(req\.accessToken!, req\.role\)/)
})
