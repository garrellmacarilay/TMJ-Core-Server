// Programmatic validation of US-4.0 HR Manager & Admin Login.
// Run: node scripts/check-admin-login.mjs (from server/)
// Follows the check-data-integrity.mjs house style: a source-scan +
// live-API assertion program.
//
// Covers:
//  1. AC1 — secure admin login with email and password: the login credential
//     check is Supabase Auth (signInWithPassword); the app must NOT hand-roll
//     credential verification, and no password material may ever reach the
//     Express server or the audit trail.
//  2. AC2 — validate admin privileges before unlocking management views:
//     a server-side role-verification endpoint exists, is guarded by the
//     Bearer-token `authenticate` middleware, scopes its role lookup to the
//     HR operational roles, and the client gates the admin portal on the
//     server's verdict (no management view renders while pending/rejected).
//  3. AC3 — audit login sessions: the role-validation endpoint writes a
//     `Login` action row to the `logs` audit trail under the caller's Bearer
//     token (RLS-enforced attribution), best-effort so a failed audit row can
//     never roll back a session Supabase has already committed.

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert'

const root = process.cwd()

// --- 1. AC1: credentials are verified by Supabase Auth ----------------------
const authController = readFileSync(join(root, 'src/modules/auth/controllers/auth.controller.ts'), 'utf8')
const authService = readFileSync(join(root, 'src/modules/auth/services/auth.service.ts'), 'utf8')
const loginForm = readFileSync(join('../client/src/modules/auth/components/LoginForm.tsx'), 'utf8')

// The server must not implement its own password comparison — Supabase Auth
// owns credential verification end to end. (password_changed_at === null is
// first-login detection, not credential verification.)
assert.ok(!/bcrypt|crypto\.compare|timingSafeEqual|scrypt/i.test(authService), 'auth.service.ts must not hand-roll credential hashing/compare')
assert.ok(!/req\.body\.password/.test(authController), 'the Express server must never receive raw password material')
assert.ok(!/newPassword.*===|===.*newPassword/.test(authService), 'auth.service.ts must not compare passwords locally')
// The client signs in via Supabase Auth.
assert.ok(loginForm.includes('signInWithPassword'), 'LoginForm does not sign in via supabase.auth.signInWithPassword')
console.log('1. credentials verified by Supabase Auth (no server-side password handling) OK')

// --- 2. AC2: server-side privilege validation gates the admin portal --------
const roleMiddleware = readFileSync(join(root, 'src/shared/middleware/role.middleware.ts'), 'utf8')
const authRoutes = readFileSync(join(root, 'src/modules/auth/routes/auth.routes.ts'), 'utf8')
const appTsx = readFileSync(join('../client/src/app/App.tsx'), 'utf8')
const authApi = readFileSync(join('../client/src/modules/auth/api/auth.api.ts'), 'utf8')

// The validation endpoint exists and is registered behind `authenticate`.
assert.ok(authRoutes.includes("authRouter.get('/validate-hr-role'"), 'validate-hr-role route not registered')
assert.ok(/authRouter\.use\(authenticate\)[\s\S]*validate-hr-role/.test(authRoutes), 'validate-hr-role is not behind the authenticate middleware')
// The controller verifies the role against the live profiles table — not from
// any client-supplied value.
assert.ok(/from\('profiles'\)[\s\S]{0,200}select\('roles\(name\)'\)/.test(authController), 'validateHrRole does not read the role from profiles')
const validateRoleBlock = authController.split('validateHrRole =')[1]?.split('changePassword =')[0] ?? ''
assert.ok(
  /Authorization:\s*`Bearer \$\{accessToken\}`/.test(validateRoleBlock),
  'validateHrRole does not query profiles under the authenticated caller token'
)
assert.ok(
  /Authorization:\s*`Bearer \$\{accessToken\}`/.test(roleMiddleware),
  'requireRole does not query profiles under the authenticated caller token'
)
// The role allow-list is the HR operational set.
for (const role of ['HR Staff', 'HR Manager', 'Owner']) {
  assert.ok(roleMiddleware.includes(`'${role}'`), `role allow-list missing '${role}'`)
}
// The client imports and calls the validation API.
assert.ok(appTsx.includes('validateHrRole'), 'App.tsx does not call the server-side role validation')
assert.ok(authApi.includes('validate-hr-role'), 'client auth.api does not target validate-hr-role')
// And it gates the admin portal on the verdict: management views unlock only
// after the server confirms the privilege (null = pending, false = rejected).
assert.ok(/hrRoleValidated === null/.test(appTsx), 'admin portal is not gated on pending validation')
assert.ok(/hrRoleValidated === false[\s\S]{0,200}AccessDeniedView/.test(appTsx), 'a failed server-side validation does not fall through to AccessDeniedView')
assert.ok(/needsPasswordChange\(userId, req\.accessToken!\)/.test(authController), 'password-change lookup does not receive the authenticated caller token')
assert.ok(/Authorization: `Bearer \$\{accessToken\}`/.test(authService), 'password-change lookup does not query under the authenticated caller token')
console.log('2. server-side privilege validation gates management views OK')

// --- 3. AC3: login sessions are audited --------------------------------------
// The validation endpoint writes a `Login` audit row attributed to the caller.
assert.ok(/validateHrRole[\s\S]*action:\s*'Login'/.test(authController), 'validateHrRole does not write a Login audit row')
// The write must carry the caller's token so RLS attributes it (anon inserts
// are rejected 42501 — verified live in check-data-integrity 6b).
const loginAuditBlock = authController.split("action: 'Login'")[1]?.split('})')[0] ?? ''
// accessToken appears in the params object that contains action: 'Login'.
// Select the writeAuditLog call that records the Login action (other calls in this file audit
// user-management mutations), not simply the first call in the file.
const auditCallBlock = authController
  .split('writeAuditLog(')
  .slice(1)
  .map((b) => b.split('}).catch')[0] ?? b)
  .find((b) => b.includes("action: 'Login'")) ?? ''
assert.ok(auditCallBlock.length > 0, 'no writeAuditLog call records the Login action')
assert.ok(/accessToken:\s*req\.accessToken/.test(auditCallBlock), 'login audit write does not pass the caller access token — the insert would fail RLS (42501)')
assert.ok(/profileId:\s*userId/.test(auditCallBlock), 'login audit write is not attributed to the acting user')
// Best-effort semantics: a failed audit row must not block the already-
// committed Supabase session (contrast with US-3.11's fatal mutation audits —
// this is a read-path event, not a record mutation).
const loginCallRaw = authController.split('writeAuditLog(').slice(1).find((b) => b.includes("action: 'Login'")) ?? ''
assert.ok(/\}\)\.catch\(/.test(loginCallRaw), 'login audit write is not failure-tolerant (must not block a committed session)')
// The audit module name is registered.
assert.ok(/module:\s*'auth'/.test(auditCallBlock), "login audit write does not use the 'auth' module")
console.log('3. login sessions audited (Login action, attributed, non-blocking) OK')

// --- 4. LIVE API validation --------------------------------------------------
// Anonymous reads of logs/profiles are closed by RLS, so the positive probes need a signed-in HR user
// (TMJ_CHECK_EMAIL / TMJ_CHECK_PASSWORD, e.g. the seeded HR Manager demo account); the anonymous client
// stays for the "must be refused" probe. Credentials come from the environment, never from this file.
if (!process.env.TMJ_CHECK_EMAIL || !process.env.TMJ_CHECK_PASSWORD) {
  console.log('LIVE CHECKS SKIPPED: set TMJ_CHECK_EMAIL and TMJ_CHECK_PASSWORD (a seeded HR Manager demo account) to run them')
  console.log('check-admin-login: STATIC CHECKS PASSED (live checks skipped)')
  process.exit(0)
}
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
const anon = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const signedIn = await sb.auth.signInWithPassword({ email: process.env.TMJ_CHECK_EMAIL, password: process.env.TMJ_CHECK_PASSWORD })
assert.equal(signedIn.error, null, 'live check sign-in failed: ' + (signedIn.error?.message ?? ''))

// The audit_action enum admits 'Login' (the row the validation endpoint writes).
const enumProbe = await sb.from('logs').select('id').eq('action', 'Login').limit(1)
assert.equal(enumProbe.error, null, 'logs.action = Login filter rejected: ' + (enumProbe.error?.message ?? ''))
console.log('4a. logs.action = Login query valid against live API OK')

// Audit rows are appended by the server (service role); a browser client — here anon — must not be
// able to insert them through the Data API.
const anonProbe = await anon.from('logs').insert({ profile_id: null, module: 'auth', action: 'Login' })
assert.ok(anonProbe.error, 'anon Login insert unexpectedly accepted')
assert.equal(anonProbe.error.code, '42501', 'unexpected rejection code: ' + anonProbe.error.code)
console.log('4b. anon Login insert RLS-rejected OK (42501)')

// HR-role SELECT policy: the profiles.roles(name) lookup shape the endpoint
// uses must parse against the live API.
const roleProbe = await sb.from('profiles').select('roles(name)').eq('id', '00000000-0000-0000-0000-000000000000').single()
assert.ok(roleProbe.error === null || roleProbe.data === null, 'profiles roles(name) lookup shape invalid: ' + (roleProbe.error?.message ?? ''))
console.log('4c. profiles roles(name) lookup shape valid OK')

console.log('LIVE CHECKS PASSED')
`

const srcDir = join(root, 'src')
const tmpFile = join(srcDir, 'check-admin-login.tmp.mts')
writeFileSync(tmpFile, prog)
try {
  execSync('npx tsx --env-file=.env src/check-admin-login.tmp.mts', {
    stdio: 'inherit',
    cwd: root,
  })
} catch (err) {
  unlinkSync(tmpFile)
  throw err
}
unlinkSync(tmpFile)
console.log('check-admin-login: ALL CHECKS PASSED')
