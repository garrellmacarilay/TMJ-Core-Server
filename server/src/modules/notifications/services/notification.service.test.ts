import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { ROLE_PERMISSIONS } from '../../../shared/auth/permissions'
import { createNotification, isUuid, parseListQuery } from './notification.service'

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
  assert.deepEqual(ROLE_PERMISSIONS.Applicant, ['applications:self', 'notifications:self'])
  for (const permissions of Object.values(ROLE_PERMISSIONS)) {
    assert.ok(permissions.includes('notifications:self'))
  }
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

test('application decisions notify the applicant, and only an applicant', () => {
  const applicants = readFileSync(join(__dirname, '../../applicants/services/applicant.service.ts'), 'utf8')
  assert.match(applicants, /await createNotification\(\{\s*sender_id: actingProfileId,\s*receiver_id: current\.profile_id/)
  assert.match(applicants, /type: isApprove \? 'Approval' : 'Decline',\s*\}, \['Applicant'\]\)/)
  assert.doesNotMatch(applicants, /client\.from\('notifications'\)\.insert/)
})

type Receiver = { status: string; roles: { name: string } | Array<{ name: string }> } | null

/** Fake service-role client: one canned recipient profile, and a record of what was inserted. */
function fakeAdmin(receiver: Receiver, opts: { lookupError?: string; insertError?: string } = {}) {
  const inserted: unknown[] = []
  const looked: string[] = []
  return {
    inserted,
    looked,
    admin: () => ({
      from: (table: string) =>
        table === 'profiles'
          ? {
              select: () => ({
                eq: (_column: string, id: string) => {
                  looked.push(id)
                  return { maybeSingle: async () => ({ data: receiver, error: opts.lookupError ? { message: opts.lookupError } : null }) }
                },
              }),
            }
          : {
              insert: async (value: unknown) => {
                inserted.push(value)
                return { error: opts.insertError ? { message: opts.insertError } : null }
              },
            },
    }),
  }
}
const row = { sender_id: 's1', receiver_id: 'r1', title: 'Reminder', message: 'm', type: 'Reminder' as const }

test('a notification is created only for an active recipient whose role is in the intended audience', async () => {
  const ok = fakeAdmin({ status: 'Active', roles: { name: 'HR Staff' } })
  assert.equal(await createNotification(row, ['HR Staff', 'HR Manager'], ok.admin), true)
  assert.deepEqual(ok.inserted, [row])
  assert.deepEqual(ok.looked, ['r1'])
  // The embedded role may come back as a one-element list.
  const listed = fakeAdmin({ status: 'Active', roles: [{ name: 'Owner' }] })
  assert.equal(await createNotification(row, ['Owner'], listed.admin), true)
})

test('a recipient of the wrong role, an inactive one or a missing one gets nothing', async () => {
  const cases: Receiver[] = [
    { status: 'Active', roles: { name: 'Applicant' } },
    { status: 'Active', roles: { name: 'Owner' } },
    { status: 'Inactive', roles: { name: 'HR Staff' } },
    { status: 'Active', roles: { name: 'Not A Role' } },
    null,
  ]
  const silence = console.error
  console.error = () => {}
  try {
    for (const receiver of cases) {
      const fake = fakeAdmin(receiver)
      assert.equal(await createNotification(row, ['HR Staff'], fake.admin), false)
      assert.deepEqual(fake.inserted, [], JSON.stringify(receiver))
    }
  } finally {
    console.error = silence
  }
})

test('lookup and insert failures are reported as false, never thrown', async () => {
  const silence = console.error
  console.error = () => {}
  try {
    const lookup = fakeAdmin({ status: 'Active', roles: { name: 'HR Staff' } }, { lookupError: 'down' })
    assert.equal(await createNotification(row, ['HR Staff'], lookup.admin), false)
    const insert = fakeAdmin({ status: 'Active', roles: { name: 'HR Staff' } }, { insertError: 'denied' })
    assert.equal(await createNotification(row, ['HR Staff'], insert.admin), false)
  } finally {
    console.error = silence
  }
})
