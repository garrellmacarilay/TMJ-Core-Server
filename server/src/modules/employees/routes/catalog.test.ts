import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { clientCompanySchema, positionSchema } from '../../../shared/utils/zod'
import { hasPermission } from '../../../shared/auth/permissions'

test('catalog inputs are trimmed, bounded, and blanks become null', () => {
  assert.equal(clientCompanySchema.safeParse({ company_name: '  ' }).success, false)
  const company = clientCompanySchema.parse({ company_name: ' Delta Foods ', manager_name: '', contact_number: ' 0917 ' })
  assert.deepEqual(company, { company_name: 'Delta Foods', manager_name: null, contact_number: '0917' })
  assert.equal(positionSchema.safeParse({ name: 'x'.repeat(256) }).success, false)
  assert.deepEqual(positionSchema.partial().parse({ active: false }), { active: false })
  assert.equal(positionSchema.partial().safeParse({ active: 'no' }).success, false)
})

test('catalog is HR Staff only, mounted ahead of /employees/:id, and never deletes', () => {
  const routes = readFileSync(join(__dirname, 'catalog.routes.ts'), 'utf8')
  const service = readFileSync(join(__dirname, '../services/catalog.service.ts'), 'utf8')
  const app = readFileSync(join(__dirname, '../../../app.ts'), 'utf8')
  assert.match(routes, /catalogRouter\.use\(authenticate\)\s*\ncatalogRouter\.use\(requirePermission\('catalog:manage'\)\)/)
  assert.ok(app.indexOf("app.use('/api/employees/catalog', catalogRouter)") < app.indexOf("app.use('/api', workerRouter)"))
  assert.doesNotMatch(routes + service, /\.delete\(|getSupabaseAdmin/)
  assert.match(service, /writeAuditLog\(\{[\s\S]*?action: 'Create'/)
  assert.match(service, /writeAuditLog\(\{[\s\S]*?action: 'Update'/)
  assert.equal(hasPermission('HR Staff', 'catalog:manage'), true)
  for (const role of ['HR Manager', 'Owner', 'Employee', 'Applicant'] as const) assert.equal(hasPermission(role, 'catalog:manage'), false)
  assert.equal(hasPermission('HR Manager', 'catalog:approve'), true)
  for (const role of ['HR Staff', 'Owner', 'Employee', 'Applicant'] as const) assert.equal(hasPermission(role, 'catalog:approve'), false)
})
