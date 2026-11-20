import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const authApi = readFileSync(new URL('./api/auth.api.ts', import.meta.url), 'utf8')
const loginForm = readFileSync(new URL('./components/LoginForm.tsx', import.meta.url), 'utf8')
const app = readFileSync(new URL('../../app/App.tsx', import.meta.url), 'utf8')
const dashboard = readFileSync(new URL('../analytics/components/Dashboard.tsx', import.meta.url), 'utf8')
const workerDashboard = readFileSync(new URL('../employees/components/WorkerDashboardView.tsx', import.meta.url), 'utf8')
const applicantPortal = readFileSync(new URL('../applicants/components/ApplicantApplicationForm.tsx', import.meta.url), 'utf8')

test('HR role validation uses the route mounted by the Express app', () => {
  assert.match(authApi, /fetch\(`\$\{API_BASE\}\/validate-hr-role`/)
  assert.doesNotMatch(authApi, /\/auth\/validate-hr-role/)
})

test('password login does not promise an email-verification flow', () => {
  assert.match(loginForm, /supabase\.auth\.signInWithPassword/)
  assert.match(loginForm, /Use the email assigned to your account/)
  assert.doesNotMatch(loginForm, /send a verification link/i)
})

test('demo account roles resolve to their assigned portal', () => {
  assert.match(app, /role === 'Applicant'/)
  assert.match(app, /isEmployee/)
  assert.match(app, /isHrRole/)
})

test('TMJ demo greetings use the email prefix without changing real-user names', () => {
  for (const source of [dashboard, workerDashboard, applicantPortal]) {
    assert.match(source, /user\.email\?\.endsWith\('@tmj-demo\.com'\)/)
    assert.match(source, /user\.email\.split\('@'\)\[0\]/)
  }
})
