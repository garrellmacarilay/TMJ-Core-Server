import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { isUuid, parseListQuery } from './notification.service'

test('list query is clamped and defaults are safe', () => {
  assert.deepEqual(parseListQuery({}), { limit: 20, offset: 0, unreadOnly: false })
  assert.deepEqual(parseListQuery({ limit: '500', offset: '-4', unread: 'true' }), { limit: 100, offset: 0, unreadOnly: true })
  assert.deepEqual(parseListQuery({ limit: 'abc', offset: '1.5', unread: 'yes' }), { limit: 20, offset: 0, unreadOnly: false })
  assert.equal(parseListQuery({ limit: '0' }).limit, 1)
})

test('notification ids must be UUIDs', () => {
  assert.equal(isUuid('3f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b'), true)
  assert.equal(isUuid("1' or '1'='1"), false)
  assert.equal(isUuid(undefined), false)
})

test('every query is scoped to the caller and guarded by notifications:self', () => {
  const service = readFileSync(join(__dirname, 'notification.service.ts'), 'utf8')
  const routes = readFileSync(join(__dirname, '../routes/notification.routes.ts'), 'utf8')
  assert.equal((service.match(/\.from\('notifications'\)/g) ?? []).length, 5)
  assert.equal((service.match(/\.eq\('receiver_id', userId\)/g) ?? []).length, 4)
  assert.match(service, /Authorization: `Bearer \$\{accessToken\}`/)
  // Self-service reads/updates stay on the caller token; only server-side creation uses the service role.
  const selfService = service.slice(service.indexOf('export class NotificationService'))
  assert.doesNotMatch(selfService, /getSupabaseAdmin|SERVICE_ROLE/)
  assert.match(routes, /notificationRouter\.use\(authenticate\)\s*\nnotificationRouter\.use\(requirePermission\('notifications:self'\)\)/)
  assert.ok(routes.indexOf("'/read-all'") < routes.indexOf("'/:id/read'"))
})

test('server-side notification creation is non-fatal and used by application decisions', () => {
  const service = readFileSync(join(__dirname, 'notification.service.ts'), 'utf8')
  const applicants = readFileSync(join(__dirname, '../../applicants/services/applicant.service.ts'), 'utf8')
  assert.match(service, /export async function createNotification[\s\S]*?getSupabaseAdmin\(\)\.from\('notifications'\)\.insert\(row\)[\s\S]*?return false/)
  assert.match(applicants, /await createNotification\(\{\s*sender_id: actingProfileId,\s*receiver_id: current\.profile_id/)
  assert.doesNotMatch(applicants, /client\.from\('notifications'\)\.insert/)
})
