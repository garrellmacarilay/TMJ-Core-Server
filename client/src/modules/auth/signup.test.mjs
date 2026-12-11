import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const signup = readFileSync(new URL('./components/SignupForm.tsx', import.meta.url), 'utf8')

test('applicant signup creates the account through Supabase Auth with names only', () => {
  assert.match(signup, /supabase\.auth\.signUp\(/)
  assert.match(signup, /data: \{ first_name: firstName\.trim\(\), last_name: lastName\.trim\(\) \}/)
  // The role comes from the handle_new_user trigger, never from the client.
  assert.doesNotMatch(signup, /role_id|role:/)
})

test('signup does not reveal whether an email is already registered', () => {
  assert.match(signup, /!\/already registered\/i\.test\(authError\.message\)/)
})

test('signup enforces the password strength rule shown to the user', () => {
  assert.match(signup, /const STRONG_PASSWORD = \/\^\(\?=\.\*\[A-Za-z\]\)\(\?=\.\*\\d\)\.\{8,\}\$\//)
  assert.match(signup, /password !== confirmPassword/)
})
