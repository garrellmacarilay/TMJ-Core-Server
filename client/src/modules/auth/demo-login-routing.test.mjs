import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const authApi = readFileSync(new URL('./api/auth.api.ts', import.meta.url), 'utf8')
const loginForm = readFileSync(new URL('./components/LoginForm.tsx', import.meta.url), 'utf8')

test('HR role validation uses the route mounted by the Express app', () => {
  assert.match(authApi, /fetch\(`\$\{API_BASE\}\/validate-hr-role`/)
  assert.doesNotMatch(authApi, /\/auth\/validate-hr-role/)
})

test('password login does not promise an email-verification flow', () => {
  assert.match(loginForm, /supabase\.auth\.signInWithPassword/)
  assert.match(loginForm, /Use the email assigned to your account/)
  assert.doesNotMatch(loginForm, /send a verification link/i)
})
