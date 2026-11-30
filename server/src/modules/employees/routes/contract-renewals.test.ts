import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { hasPermission } from '../../../shared/auth/permissions'

test('Contract Renewals is guarded by contracts:view, granted to Owner, HR Manager and HR Staff only', () => {
  const routes = readFileSync(join(__dirname, 'worker.routes.ts'), 'utf8')
  assert.match(routes, /get\('\/employees\/contract-renewals', requirePermission\('contracts:view'\), hrController\.contractRenewals\)/)
  for (const role of ['Owner', 'HR Manager', 'HR Staff'] as const) assert.equal(hasPermission(role, 'contracts:view'), true)
  for (const role of ['Employee', 'Applicant'] as const) assert.equal(hasPermission(role, 'contracts:view'), false)
})
