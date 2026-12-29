import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAvatarService, type AvatarStorage } from './avatar.service'

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)])
const ID = '11111111-1111-4111-8111-111111111111'

/** Fakes for the profiles table, B2 and the audit log; every call is recorded. */
function setup(opts: { path?: string | null; updateError?: string; accountGone?: boolean } = {}) {
  const state = { path: opts.path ?? null }
  const calls = { updates: [] as Array<Record<string, unknown>>, uploaded: [] as string[], removed: [] as string[], audits: [] as any[], filters: [] as string[] }
  const admin = () => ({
    from: (table: string) => {
      assert.equal(table, 'profiles')
      return {
        select: () => ({ eq: (col: string, id: string) => { calls.filters.push(`${col}=${id}`); return { maybeSingle: async () => ({ data: { avatar_path: state.path }, error: null }) } } }),
        update: (values: Record<string, unknown>) => ({
          eq: (col: string, id: string) => {
            calls.filters.push(`${col}=${id}`)
            calls.updates.push(values)
            if (!opts.updateError && !opts.accountGone) state.path = values.avatar_path as string | null
            const result = Promise.resolve(opts.updateError ? { data: null, error: { message: opts.updateError } } : { data: opts.accountGone ? [] : [{ id }], error: null })
            return Object.assign(result, { select: () => result })
          },
        }),
      }
    },
  })
  const storage: AvatarStorage = {
    upload: async (profileId, _buffer, contentType) => {
      const key = `avatars/${profileId}/photo/new-${calls.uploaded.length}.${contentType === 'image/png' ? 'png' : 'jpg'}`
      calls.uploaded.push(key)
      return key
    },
    signedUrl: async (key) => `https://signed.example/${key}?sig=1`,
    remove: async (key) => { calls.removed.push(key) },
  }
  const audit = (async (entry: unknown) => { calls.audits.push(entry) }) as any
  return { service: createAvatarService({ admin, storage, audit }), calls, state }
}

test('a valid photo is stored under the user\'s own folder, activated, and returned as a signed URL', async () => {
  const { service, calls, state } = setup()
  const url = await service.set(ID, JPEG, { ipAddress: '10.0.0.1', accessToken: 't' })

  assert.equal(calls.uploaded.length, 1)
  assert.ok(calls.uploaded[0].startsWith(`avatars/${ID}/photo/`))
  assert.deepEqual(calls.updates, [{ avatar_path: calls.uploaded[0] }])
  assert.equal(state.path, calls.uploaded[0])
  assert.match(url, /^https:\/\/signed\.example\/avatars\//)
  assert.deepEqual(calls.removed, [], 'nothing to delete on a first upload')
})

test('replacing a photo deletes the previous file, and a failed delete does not fail the change', async () => {
  const { service, calls } = setup({ path: `avatars/${ID}/photo/old.jpg` })
  await service.set(ID, JPEG)
  assert.deepEqual(calls.removed, [`avatars/${ID}/photo/old.jpg`])

  // Backblaze fails when deleting the old file: the new photo is already active, so the change still succeeds.
  const svc = createAvatarService({
    admin: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { avatar_path: `avatars/${ID}/photo/old.jpg` }, error: null }) }) }), update: () => ({ eq: () => ({ select: async () => ({ data: [{ id: ID }], error: null }) }) }) }) }),
    storage: { upload: async () => `avatars/${ID}/photo/n.jpg`, signedUrl: async (k) => k, remove: async () => { throw new Error('b2 down') } },
    audit: (async () => undefined) as any,
  })
  assert.equal(await svc.set(ID, JPEG), `avatars/${ID}/photo/n.jpg`)
})

test('files that are not JPG/PNG/WebP, are empty, or exceed 2 MB are refused before anything is stored', async () => {
  const { service, calls } = setup()
  await assert.rejects(service.set(ID, Buffer.from('%PDF-1.7 renamed.jpg')), (e: any) => e.status === 400 && /JPG, PNG or WebP/.test(e.message))
  await assert.rejects(service.set(ID, Buffer.from('<svg onload="alert(1)"></svg>')), (e: any) => e.status === 400)
  await assert.rejects(service.set(ID, Buffer.alloc(0)), (e: any) => e.status === 400)
  await assert.rejects(service.set(ID, Buffer.concat([JPEG, Buffer.alloc(2 * 1024 * 1024)])), (e: any) => e.status === 413 && /2 MB/.test(e.message))
  assert.deepEqual(calls.uploaded, [])
  assert.deepEqual(calls.updates, [])
})

test('if the database refuses the new path the uploaded file is removed again', async () => {
  const { service, calls } = setup({ updateError: 'violates check constraint' })
  await assert.rejects(service.set(ID, JPEG), /violates check constraint/)
  assert.deepEqual(calls.removed, calls.uploaded)
})

test('the audit row records that a photo changed but never contains the image or its path', async () => {
  const { service, calls } = setup()
  await service.set(ID, JPEG, { ipAddress: '10.0.0.1', accessToken: 'tok' })
  assert.equal(calls.audits.length, 1)
  const [entry] = calls.audits
  assert.equal(entry.profileId, ID)
  assert.equal(entry.module, 'profiles')
  assert.equal(entry.accessToken, 'tok')
  assert.deepEqual(entry.newValues, { avatar: 'set' })
  assert.doesNotMatch(JSON.stringify(entry), /avatars\/|jpe?g|base64/i)
})

test('removing a photo clears the column, deletes the file and audits; with no photo it does nothing', async () => {
  const { service, calls, state } = setup({ path: `avatars/${ID}/photo/p.png` })
  await service.remove(ID, { accessToken: 'tok' })
  assert.deepEqual(calls.updates, [{ avatar_path: null }])
  assert.equal(state.path, null)
  assert.deepEqual(calls.removed, [`avatars/${ID}/photo/p.png`])
  assert.deepEqual(calls.audits[0].newValues, { avatar: 'none' })

  const none = setup()
  await none.service.remove(ID)
  assert.deepEqual(none.calls.updates, [])
  assert.deepEqual(none.calls.audits, [])
})

test('getUrl returns null without a photo and a signed URL with one', async () => {
  assert.equal(await setup().service.getUrl(ID), null)
  const url = await setup({ path: `avatars/${ID}/photo/p.png` }).service.getUrl(ID)
  assert.match(url ?? '', /signed\.example\/avatars\//)
})

test('a photo uploaded while the account is being deleted is not left behind', async () => {
  const { service, calls } = setup({ accountGone: true })
  await assert.rejects(service.set(ID, JPEG), { status: 404 })
  assert.deepEqual(calls.removed, calls.uploaded)
  assert.equal(calls.audits.length, 0)
})

test('every database lookup is scoped to the profile id it was given', async () => {
  const { service, calls } = setup({ path: `avatars/${ID}/photo/p.png` })
  await service.getUrl(ID)
  await service.set(ID, JPEG)
  assert.ok(calls.filters.length >= 3)
  assert.ok(calls.filters.every((f) => f === `id=${ID}`), calls.filters.join(', '))
})
