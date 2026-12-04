import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const service = readFileSync(join(__dirname, 'auth.service.ts'), 'utf8')
const listUsers = service.split('async listUsers')[1]?.split('async updateUser')[0] ?? ''

// Imported workers have a profile but no login. The accounts page acts on logins (activate, deactivate, edit),
// so it must list only profiles that have one.
test('the user accounts list leaves out profiles that have no login', () => {
  assert.match(listUsers, /\.filter\(\(row: any\) => emailById\.has\(row\.id\)\)\.map\(/)
  assert.ok(listUsers.indexOf('.filter(') < listUsers.indexOf('.map('), 'filter first, then shape')
})
