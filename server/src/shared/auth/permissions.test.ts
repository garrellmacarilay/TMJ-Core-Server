import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TMJ_PERMISSIONS, ROLE_PERMISSIONS, TMJ_ROLES } from './permissions'

// Guards against drift between the TypeScript matrix and the TMJ-020 migration seed.
const { readFileSync } = require('node:fs') as typeof import('node:fs')
const { join } = require('node:path') as typeof import('node:path')
const sql = readFileSync(join(__dirname, '../../../supabase/migrations/20261203142225_tmj_020_permission_tables.sql'), 'utf8')

test('migration seeds exactly the permission keys in permissions.ts', () => {
  const seeded = [...sql.matchAll(/^\s*\('([a-z]+:[a-z]+)',\s+'/gm)].map((m) => m[1]).sort()
  assert.deepEqual(seeded, [...TMJ_PERMISSIONS].sort())
})

test('migration seeds exactly the role/permission pairs in ROLE_PERMISSIONS', () => {
  const seeded = [...sql.matchAll(/\('([A-Za-z ]+)','([a-z]+:[a-z]+)'\)/g)].map((m) => `${m[1]}|${m[2]}`).sort()
  const expected = TMJ_ROLES.flatMap((role) => ROLE_PERMISSIONS[role].map((p) => `${role}|${p}`)).sort()
  assert.equal(expected.length, 28)
  assert.deepEqual(seeded, expected)
})
