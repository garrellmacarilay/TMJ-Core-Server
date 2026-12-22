import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isSupabaseAuthKey, mightHaveSession } from './sessionHint.ts'

const storage = (...keys) => ({ length: keys.length, key: (i) => keys[i] ?? null })
const plainUrl = { hash: '', search: '' }

test('an anonymous visitor on the landing page needs no Supabase', () => {
  assert.equal(mightHaveSession([storage(), storage()], plainUrl), false)
  assert.equal(mightHaveSession([storage('tmj-remember-me', 'theme')], { hash: '#faqs', search: '?utm_source=fb' }), false)
})

test('a stored session in either storage loads the signed-in app', () => {
  assert.equal(mightHaveSession([storage('theme'), storage('sb-abcd-auth-token')], plainUrl), true)
  assert.equal(mightHaveSession([storage('sb-abcd-auth-token-code-verifier'), storage()], plainUrl), true)
})

test('password-reset, confirmation and OAuth redirects load the signed-in app', () => {
  for (const url of [
    { hash: '#access_token=x&refresh_token=y&type=recovery', search: '' },
    { hash: '', search: '?code=abc' },
    { hash: '#error=access_denied&error_description=expired', search: '' },
    { hash: '', search: '?token_hash=t&type=signup' },
  ]) assert.equal(mightHaveSession([storage()], url), true, JSON.stringify(url))
})

test('only Supabase auth keys count as a session', () => {
  assert.equal(isSupabaseAuthKey('sb-abcd-auth-token'), true)
  assert.equal(isSupabaseAuthKey('sb-abcd-other'), false)
  assert.equal(isSupabaseAuthKey(null), false)
})
