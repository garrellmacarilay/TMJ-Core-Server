import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authRedirectError, isSupabaseAuthKey, mightHaveSession } from './sessionHint.ts'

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
    { hash: '#error_code=otp_expired', search: '' },
  ]) assert.equal(mightHaveSession([storage()], url), true, JSON.stringify(url))
})

test('only Supabase auth keys count as a session', () => {
  assert.equal(isSupabaseAuthKey('sb-abcd-auth-token'), true)
  assert.equal(isSupabaseAuthKey('sb-abcd-other'), false)
  assert.equal(isSupabaseAuthKey(null), false)
})

test('a URL without an auth error gives no message', () => {
  for (const url of [
    plainUrl,
    { hash: '#faqs', search: '' },
    { hash: '#error', search: '?utm_source=fb' },
    { hash: '#access_token=x&type=recovery', search: '' },
  ]) assert.equal(authRedirectError(url), '', JSON.stringify(url))
})

test('each failed redirect gets its own message, from the query or the hash', () => {
  for (const [params, expected] of [
    ['error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid', /expired or was already used/],
    ['error=access_denied&error_code=provider_email_needs_verification', /confirm your address/],
    ['error=server_error&error_code=unexpected_failure&error_description=Error+getting+user+email+from+external+provider', /Facebook did not share an email/],
    ['error=access_denied&error_reason=user_denied', /cancelled or not allowed/],
    ['error=server_error&error_code=unexpected_failure', /did not finish/],
    ['error_code=bad_oauth_state', /did not finish/],
    ['error_description=anything', /did not finish/],
  ]) {
    assert.match(authRedirectError({ hash: '', search: `?${params}` }), expected)
    assert.match(authRedirectError({ hash: `#${params}`, search: '' }), expected)
  }
})

test('the query wins over the hash, as in supabase-js', () => {
  assert.match(authRedirectError({ hash: '#error=server_error', search: '?error=access_denied' }), /cancelled/)
})

test('text from a crafted link is never shown', () => {
  const crafted = 'Your account is locked, call 0999 000 0000 <b>now</b>'
  for (const key of ['error', 'error_code', 'error_description']) {
    const params = new URLSearchParams({ [key]: crafted }).toString()
    for (const url of [{ hash: '', search: `?${params}` }, { hash: `#${params}`, search: '' }]) {
      assert.equal(authRedirectError(url), 'Login did not finish. Please try again, or use your email and password.')
    }
  }
})
