import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { documentRejectionSchema } from '../../../shared/utils/zod'

test('document rejection requires a trimmed reason of at most 500 characters', () => {
  assert.equal(documentRejectionSchema.safeParse({ reason: '  ' }).success, false)
  assert.equal(documentRejectionSchema.safeParse({}).success, false)
  assert.equal(documentRejectionSchema.safeParse({ reason: 'x'.repeat(501) }).success, false)
  const ok = documentRejectionSchema.safeParse({ reason: '  Blurry scan  ' })
  assert.ok(ok.success && ok.data.reason === 'Blurry scan')
})

test('rejectDocument is HR-Staff-only, scoped, guarded, and audited', () => {
  const service = readFileSync(join(__dirname, 'applicant.service.ts'), 'utf8')
  const routes = readFileSync(join(__dirname, '../routes/applicant.routes.ts'), 'utf8')
  const body = service.slice(service.indexOf('async rejectDocument('), service.indexOf('async replaceRejectedDocument('))
  assert.match(routes, /post\('\/review\/:id\/documents\/:documentId\/reject', requirePermission\('applications:review'\), controller\.rejectDocument\)/)
  assert.match(body, /this\.hrClient\(params\.accessToken\)/)
  assert.doesNotMatch(body, /getSupabaseAdmin/)
  assert.match(body, /\.eq\('applicant_id', params\.applicantId\)/)
  assert.match(body, /applicant\?\.status !== 'Pending'/)
  assert.match(body, /!doc\.is_current/)
  assert.match(body, /\.eq\('review_status', doc\.review_status\)/)
  assert.match(body, /writeAuditLog\(\{[\s\S]*accessToken: params\.accessToken/)
  assert.doesNotMatch(body, /from\('applicants'\)\s*\.update/)
})
