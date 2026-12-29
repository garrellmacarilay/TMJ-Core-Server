import assert from 'node:assert/strict'
import { test } from 'node:test'

// The shared Supabase clients are built from these; placeholders keep this file offline.
process.env.SUPABASE_URL = 'http://127.0.0.1:54321'
process.env.SUPABASE_ANON_KEY = 'test-anon-key'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key'
process.env.B2_BUCKET = 'main'

const TARGET = '3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b'
const PHOTO = { id: 'f1', bucket: 'elsewhere', storage_path: `avatars/${TARGET}/photo/p.png`, storage_provider: 'b2' }

/** Run the real controller and service with only the admin client stubbed; `calls` shows what ran, in order. */
async function run(options: { error?: { code: string; message: string }; id?: string; files?: unknown[]; filesError?: boolean } = {}) {
  const { getSupabaseAdmin } = await import('../../../config/supabaseAdmin.js')
  const { AuthController } = await import('../controllers/auth.controller.js')
  const calls: any[] = []
  const admin = getSupabaseAdmin() as any
  admin.rpc = async (fn: string, args: unknown) => { calls.push([fn, args]); return { error: options.error ?? null } }
  admin.from = (table: string) => {
    calls.push(table)
    return { select: () => ({ not: async () => options.filesError ? { data: null, error: { message: 'down' } } : { data: options.files ?? [], error: null } }) }
  }
  const result = await new Promise<{ status: number; body?: any; error?: any }>((resolve) => {
    const res: any = { code: 200, status(code: number) { this.code = code; return this }, json(body: unknown) { resolve({ status: this.code, body }) } }
    const req: any = { userId: 'actor-1', params: { id: options.id ?? TARGET }, headers: {}, ip: '10.0.0.1', body: { p_actor: 'forged' } }
    void new AuthController().deleteUser(req, res, ((error: any) => resolve({ status: error.status ?? 500, error })) as any)
  })
  return { ...result, calls }
}

test('the session actor deletes the account in the database first, then the files', async () => {
  const { status, body, calls } = await run()
  assert.equal(status, 200)
  assert.deepEqual(body, { success: true, files_pending: 0 })
  assert.deepEqual(calls, [['delete_user_account', { p_actor: 'actor-1', p_target: TARGET, p_ip: '10.0.0.1', p_bucket: 'main' }], 'file_assets'])
})

test('a refused deletion touches no file and explains why without leaking database text', async () => {
  const expected: Array<[string, number, RegExp]> = [
    ['TM004', 409, /worker record.*deactivate the account/i],
    ['TM006', 409, /another account/],
    ['23503', 409, /must be kept\. Deactivate/],
    ['23001', 409, /must be kept\. Deactivate/],
    ['P0002', 404, /not found/],
    ['TM005', 403, /not allowed/],
    ['42501', 500, /try again/], // a broken database grant is our fault, not the manager's
    ['XX000', 500, /try again/],
  ]
  for (const [code, status, message] of expected) {
    const result = await run({ error: { code, message: 'secret detail' } })
    assert.equal(result.status, status, code)
    assert.match(result.error.message, message)
    assert.doesNotMatch(result.error.message, /secret detail/)
    assert.equal(result.calls.length, 1, `${code} must not start the file cleanup`)
  }
})

test('leftover files are reported, not hidden, and do not turn the deletion into an error', async () => {
  for (const options of [{ files: [PHOTO] }, { filesError: true }]) {
    const { status, body } = await run(options)
    assert.equal(status, 200)
    assert.equal(body.files_pending, 1)
  }
})

test('your own account and malformed ids never reach the database', async () => {
  assert.equal((await run({ id: 'actor-1' })).status, 400)
  const bad = await run({ id: 'not-a-uuid' })
  assert.equal(bad.status, 404)
  assert.deepEqual(bad.calls, [])
})
