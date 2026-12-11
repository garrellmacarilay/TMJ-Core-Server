import assert from 'node:assert/strict'
import { test } from 'node:test'

// Mirrors the Supabase Auth policy (Gar, 2026-12-11): 8+ characters with letters and digits.
test('HR-created account passwords follow the Supabase password policy', async () => {
  // auth.service builds a Supabase client on import; placeholder values keep this test offline.
  process.env.SUPABASE_URL ??= 'http://127.0.0.1:54321'
  process.env.SUPABASE_ANON_KEY ??= 'test-anon-key'
  const { createUserSchema } = await import('./auth.service.js')
  const base = { email: 'new.hire@example.com', first_name: 'New', last_name: 'Hire', role_id: '00000000-0000-4000-8000-000000000000' }
  assert.equal(createUserSchema.safeParse({ ...base, password: 'abcd1234' }).success, true)
  for (const password of ['abcdefgh', '12345678', 'abc123']) {
    assert.equal(createUserSchema.safeParse({ ...base, password }).success, false, password)
  }
})
