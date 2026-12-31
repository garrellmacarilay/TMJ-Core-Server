import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { reviewProfileSchema, selfProfileSchema, submitApplicationSchema } from '../../../shared/utils/zod'
import { staffRecordPatch } from '../../employees/services/staff-record.schema'

test('self profile update accepts only identity fields', () => {
  assert.deepEqual(selfProfileSchema.parse({ first_name: ' Ana ', middle_name: '', last_name: 'Cruz' }), { first_name: 'Ana', middle_name: null, last_name: 'Cruz' })
  assert.equal(selfProfileSchema.safeParse({ first_name: '', last_name: 'Cruz' }).success, false)
  // Privilege fields are rejected outright, not silently dropped.
  for (const extra of [{ role_id: 'x' }, { status: 'Active' }, { email: 'a@b.c' }]) {
    assert.equal(selfProfileSchema.safeParse({ first_name: 'Ana', last_name: 'Cruz', ...extra }).success, false)
  }
})

test('name fields refuse digits, symbols and markup but keep real Filipino names (SCRUM-28)', async () => {
  // auth.service builds a Supabase client on import; placeholder values keep this test offline.
  process.env.SUPABASE_URL ??= 'http://127.0.0.1:54321'
  process.env.SUPABASE_ANON_KEY ??= 'test-anon-key'
  const { createUserSchema, updateUserSchema } = await import('../services/auth.service.js')
  const ok = selfProfileSchema.parse({ first_name: 'Ma. Ñiño', middle_name: "O'Neil-Dela Cruz", last_name: 'Santos Jr.' })
  assert.deepEqual(ok, { first_name: 'Ma. Ñiño', middle_name: "O'Neil-Dela Cruz", last_name: 'Santos Jr.' })
  for (const bad of [{ first_name: 'Ju4n!' }, { middle_name: '123' }, { last_name: '<b>Cruz</b>' }, { first_name: '<script>alert(1)</script>' }]) {
    assert.equal(selfProfileSchema.safeParse({ first_name: 'Ana', last_name: 'Cruz', ...bad }).success, false, JSON.stringify(bad))
  }
  const account = { email: 'new.hire@example.com', password: 'abcd1234', role_id: '00000000-0000-4000-8000-000000000000' }
  const schemas = [createUserSchema, updateUserSchema, submitApplicationSchema.shape.profile, reviewProfileSchema, staffRecordPatch.shape.profile]
  for (const [index, schema] of schemas.entries()) {
    const extra = index === 0 ? account : {}
    assert.equal(schema.safeParse({ ...extra, first_name: 'Ana', last_name: 'Dela Cruz' }).success, true, `schema ${index} good name`)
    assert.equal(schema.safeParse({ ...extra, first_name: 'Ana', last_name: '<b>Cruz</b>' }).success, false, `schema ${index} markup`)
  }
})

test('an applicant with a refused name is told why the application was not sent (SCRUM-28)', async () => {
  process.env.SUPABASE_URL ??= 'http://127.0.0.1:54321'
  process.env.SUPABASE_ANON_KEY ??= 'test-anon-key'
  const { ApplicantController } = await import('../../applicants/controllers/applicant.controller.js')
  let status = 0
  let body: any
  const res = { status(s: number) { status = s; return this }, json(b: unknown) { body = b } }
  const req = { userId: 'u1', accessToken: 't', body: { profile: { first_name: 'Juan 3', last_name: 'Cruz' } } }
  await new ApplicantController().submitApplication(req as any, res as any, (err: unknown) => { throw err })
  assert.equal(status, 400)
  assert.match(body.error, /Names may contain only letters.*ask TMJ to correct the name/)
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
