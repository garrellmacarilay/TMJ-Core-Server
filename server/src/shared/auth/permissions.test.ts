import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TMJ_PERMISSIONS, ROLE_PERMISSIONS, TMJ_ROLES } from './permissions'

// Guards against drift between the TypeScript matrix and the migration seeds
// (TMJ-020 tables + TMJ-021..025 additions).
const { readFileSync } = require('node:fs') as typeof import('node:fs')
const { join } = require('node:path') as typeof import('node:path')
const dir = join(__dirname, '../../../supabase/migrations')
// The last file is still a draft: change its path to its migrations name when it is approved and moved there.
const sql = ['20261203142225_tmj_020_permission_tables.sql', '20261203144137_tmj_021_025_permission_policies.sql', '20261204083532_employee_excel_import.sql', '20261218030832_applicant_notifications.sql', '../pending-review/20261229_factory_deletion_approval.sql']
  .map((f) => readFileSync(join(dir, f), 'utf8'))
  .join('\n')

test('migrations seed exactly the permission keys in permissions.ts', () => {
  const seeded = [...sql.matchAll(/^\s*\('([a-z]+:[a-z]+)',\s+'/gm)].map((m) => m[1]).sort()
  assert.deepEqual(seeded, [...TMJ_PERMISSIONS].sort())
})

test('current_user_has_permission requires an Active profile (latest definition)', () => {
  const files = (require('node:fs') as typeof import('node:fs')).readdirSync(dir).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()
  const bodies = files
    .map((f) => readFileSync(join(dir, f), 'utf8'))
    .filter((s) => /create or replace function public\.current_user_has_permission/i.test(s))
  assert.match(bodies[bodies.length - 1], /p\.status = 'Active'::public\.profile_status/)
})

test('migrations seed exactly the role/permission pairs in ROLE_PERMISSIONS', () => {
  const seeded = [
    ...[...sql.matchAll(/\('([A-Za-z ]+)','([a-z]+:[a-z]+)'\)/g)].map((m) => `${m[1]}|${m[2]}`),
    // later migrations grant one permission to one role: select r.id, 'key' from public.roles r where r.name = 'Role'
    ...[...sql.matchAll(/select r\.id, '([a-z]+:[a-z]+)'\s+from public\.roles r\s+where r\.name = '([A-Za-z ]+)'/g)].map((m) => `${m[2]}|${m[1]}`),
  ].sort()
  const expected = TMJ_ROLES.flatMap((role) => ROLE_PERMISSIONS[role].map((p) => `${role}|${p}`)).sort()
  assert.equal(expected.length, 37)
  assert.deepEqual(seeded, expected)
})
