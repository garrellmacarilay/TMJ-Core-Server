import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { selfProfileSchema } from '../../../shared/utils/zod'

test('self profile update accepts only identity fields', () => {
  assert.deepEqual(selfProfileSchema.parse({ first_name: ' Ana ', middle_name: '', last_name: 'Cruz' }), { first_name: 'Ana', middle_name: null, last_name: 'Cruz' })
  assert.equal(selfProfileSchema.safeParse({ first_name: '', last_name: 'Cruz' }).success, false)
  // Privilege fields are rejected outright, not silently dropped.
  for (const extra of [{ role_id: 'x' }, { status: 'Active' }, { email: 'a@b.c' }]) {
    assert.equal(selfProfileSchema.safeParse({ first_name: 'Ana', last_name: 'Cruz', ...extra }).success, false)
  }
})

test('account-management reads never use the anon client (TMJ-121 revoked anon on roles/profiles)', () => {
  const controller = readFileSync(join(__dirname, '../controllers/auth.controller.ts'), 'utf8')
  assert.doesNotMatch(controller, /from '\.\.\/\.\.\/\.\.\/config\/supabase'/)
  assert.doesNotMatch(controller, /await supabase\b/)
  assert.match(controller, /await this\.caller\(req\)\.from\('roles'\)/)
})

test('PATCH /auth/me is account:self and runs under the caller token', () => {
  const routes = readFileSync(join(__dirname, 'auth.routes.ts'), 'utf8')
  const controller = readFileSync(join(__dirname, '../controllers/auth.controller.ts'), 'utf8')
  const handler = controller.slice(controller.indexOf('updateCurrentUser = async'), controller.indexOf('getStatus = async'))
  assert.match(routes, /authRouter\.patch\('\/auth\/me', requirePermission\('account:self'\), authController\.updateCurrentUser\)/)
  assert.match(handler, /Authorization: `Bearer \$\{req\.accessToken\}`/)
  assert.match(handler, /\.eq\('id', req\.userId!\)/)
  assert.doesNotMatch(handler, /getSupabaseAdmin|SERVICE_ROLE/)
  assert.match(handler, /writeAuditLog\(/)
})
