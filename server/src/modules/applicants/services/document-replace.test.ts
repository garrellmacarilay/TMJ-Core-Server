import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { hasPermission } from '../../../shared/auth/permissions'

const service = readFileSync(join(__dirname, 'applicant.service.ts'), 'utf8')
const routes = readFileSync(join(__dirname, '../routes/applicant.routes.ts'), 'utf8')
const body = service.slice(service.indexOf('async replaceRejectedDocument('), service.indexOf('async listDocuments('))

test('replace route is Applicant-only (applications:self)', () => {
  assert.match(routes, /post\('\/me\/documents\/:documentId\/replace', requirePermission\('applications:self'\), controller\.replaceDocument\)/)
  assert.equal(hasPermission('Applicant', 'applications:self'), true)
  for (const role of ['Employee', 'HR Staff', 'HR Manager', 'Owner'] as const) assert.equal(hasPermission(role, 'applications:self'), false)
})

test('ownership and state are checked with the caller token before any service-role write', () => {
  const firstAdminUse = body.indexOf('getSupabaseAdmin()')
  for (const guard of [
    "applicant?.profile_id !== params.userId",
    "applicant.status !== 'Pending'",
    "!doc.is_current || doc.review_status !== 'Rejected'",
    "asset.uploaded_by !== params.userId || asset.storage_provider !== 'b2'",
  ]) {
    const at = body.indexOf(guard)
    assert.ok(at > 0 && at < firstAdminUse, `guard must precede service-role use: ${guard}`)
  }
  assert.match(body, /this\.hrClient\(params\.accessToken\)/)
})

test('old version is retired before the new one is inserted, with compensation and audit', () => {
  const retire = body.indexOf("update({ is_current: false, review_status: 'Superseded' })")
  const insert = body.indexOf('.insert({')
  assert.ok(retire > 0 && insert > retire)
  assert.match(body, /\.eq\('review_status', 'Rejected'\)\s*\.select\('id'\)/)
  assert.match(body, /supersedes_document_id: doc\.id/)
  assert.match(body, /if \(insertError \|\| !created\) \{\s*await admin\.from\('applicant_documents'\)\.update\(\{ is_current: true, review_status: 'Rejected' \}\)/)
  assert.match(body, /writeAuditLog\(\{/)
  assert.doesNotMatch(body, /\.delete\(/)
})
