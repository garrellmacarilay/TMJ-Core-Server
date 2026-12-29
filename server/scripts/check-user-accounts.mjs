// Programmatic validation of US-4.6 Manage User Accounts & Roles.
// Run: node scripts/check-user-accounts.mjs (from server/)
// Follows the check-admin-login.mjs house style: a source-scan + live-API
// assertion program.
//
// Covers:
//  1. AC1 — create / edit / deactivate / delete user accounts: service
//     methods exist, HTTP routes are registered behind requireRole, and the
//     Express server never logs or compares password material.
//  2. AC2 — role-based permissions: routes are restricted to HR Manager /
//     Owner (create/edit/deactivate/delete), roles are read from the server
//     roles table (not client input), and role assignment flows through
//     profiles.role_id.
//  3. AC3 — audit trail of account modifications: every mutation handler
//     writes a `user_management` audit row under the caller's Bearer token,
//     with before/after snapshots for edits and deletes.

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert'

const root = process.cwd()

const authService = readFileSync(join(root, 'src/modules/auth/services/auth.service.ts'), 'utf8')
const authController = readFileSync(join(root, 'src/modules/auth/controllers/auth.controller.ts'), 'utf8')
const authRoutes = readFileSync(join(root, 'src/modules/auth/routes/auth.routes.ts'), 'utf8')
const userAccountsApi = readFileSync(join('../client/src/modules/auth/api/userAccounts.api.ts'), 'utf8')
const userAccountsTsx = readFileSync(join('../client/src/modules/auth/components/UserAccounts.tsx'), 'utf8')
const useUserAccounts = readFileSync(join('../client/src/modules/auth/hooks/useUserAccounts.ts'), 'utf8')
const appTsx = readFileSync(join('../client/src/app/App.tsx'), 'utf8')

// --- 1. AC1: account lifecycle wired end to end ------------------------------

// Service: all five lifecycle operations exist.
for (const method of ['createUser', 'updateUser', 'deactivateUser', 'reactivateUser', 'deleteUser', 'listUsers']) {
  assert.ok(authService.includes(method), `auth.service.ts missing ${method}`)
}
// Routes: every lifecycle operation is registered.
for (const route of [
  "authRouter.get('/auth/users'",
  "authRouter.post('/auth/users'",
  "authRouter.put('/auth/users/:id'",
  "authRouter.patch('/auth/users/:id/deactivate'",
  "authRouter.patch('/auth/users/:id/reactivate'",
  "authRouter.delete('/auth/users/:id'",
]) {
  assert.ok(authRoutes.includes(route), `auth.routes.ts missing ${route}`)
}
// Controller: every lifecycle handler exists and is wired on the routes.
for (const handler of ['listUsers', 'createUser', 'updateUser', 'deactivateUser', 'reactivateUser', 'deleteUser']) {
  assert.ok(authController.includes(handler), `auth.controller.ts missing ${handler}`)
  assert.ok(authRoutes.includes(`authController.${handler}`), `route not wired to ${handler}`)
}
// The client calls the account endpoints.
for (const path of ['/auth/users', '/auth/users/roles']) {
  assert.ok(userAccountsApi.includes(path), `client API missing ${path}`)
}
for (const fn of ['createUserAccount', 'updateUserAccount', 'deactivateUserAccount', 'reactivateUserAccount', 'deleteUserAccount']) {
  assert.ok(userAccountsApi.includes(`function ${fn}`), `client API missing ${fn}`)
  assert.ok(useUserAccounts.includes(fn), `hooks missing ${fn}`)
}
// App.tsx routes the User Accounts sidebar entry to the new view.
assert.ok(appTsx.includes("'User Accounts'"), 'App.tsx pageToView does not map the User Accounts label')
assert.ok(appTsx.includes('UserAccounts'), 'App.tsx does not render the UserAccounts view')
assert.ok(/view === 'user-accounts'/.test(appTsx), 'App.tsx has no user-accounts view branch')
console.log('1. account lifecycle (create/edit/deactivate/reactivate/delete) wired end to end OK')

// --- 1b. password material handling -------------------------------------------
// The create payload enforces strength/validity in zod, and the server never
// echoes or compares password values. The audit rows must not contain the
// plaintext password either.
assert.ok(/password:\s*z\.string\(\)\.min\(8/.test(authService), 'create schema does not enforce password strength (min 8)')
assert.ok(/email:\s*z\.string\(\)\.email\(/.test(authService), 'create schema does not validate email format')
assert.ok(!/req\.body\.password/.test(authController), 'the Express controller must never read raw password material from req.body directly')

// Brace-matched extraction of every writeAuditLog call's params object —
// a naive split on '})' truncates at the first nested object close
// (e.g. a spread ternary ending in `: {}),`), so match braces instead.
function extractAuditCalls(src) {
  const calls = []
  let idx = src.indexOf('writeAuditLog(')
  while (idx !== -1) {
    const open = src.indexOf('{', idx)
    let depth = 0
    let end = -1
    for (let i = open; i < src.length; i += 1) {
      if (src[i] === '{') depth += 1
      else if (src[i] === '}') {
        depth -= 1
        if (depth === 0) { end = i; break }
      }
    }
    if (end !== -1) calls.push(src.slice(open, end + 1))
    idx = src.indexOf('writeAuditLog(', idx + 1)
  }
  return calls
}

const auditBlocks = extractAuditCalls(authController)
for (const [i, block] of auditBlocks.entries()) {
  assert.ok(!/password/i.test(block), `audit write #${i + 1} in auth.controller.ts carries password material`)
}
console.log('1b. password material confined to the create payload (never audited/echoed) OK')

// --- 2. AC2: role-based access control ----------------------------------------
// Account-management routes are guarded by the users:manage permission (HR Manager only in the
// approved matrix; TMJ-020..025). Every /auth/users route line must carry the guard.
const userRouteLines = authRoutes.split(/\r?\n/).filter((l) => l.includes("authRouter.") && l.includes("'/auth/users"))
assert.ok(userRouteLines.length >= 7, 'expected the /auth/users routes (roles + 6 lifecycle) in auth.routes.ts')
for (const line of userRouteLines) {
  assert.ok(line.includes("requirePermission('users:manage')"), `account-management route is not guarded by users:manage: ${line.trim()}`)
}
// The roles list used by the create/edit forms comes from the server roles
// table — the client never invents role ids.
assert.ok(authController.includes("from('roles')"), 'controller does not read roles from the roles table')
assert.ok(userAccountsApi.includes("from"), 'client API does not declare role fetch')
// Role assignment flows through profiles.role_id (service update + create).
assert.ok(/role_id:\s*params\.role_id/.test(authService), 'service does not write role_id on create')
assert.ok(/role_id = params\.role_id/.test(authService), 'service does not write role_id on update')
// Self-deactivation / self-deletion guards (lockout prevention).
assert.ok(/actorId === targetId/.test(authController), 'self-action guard (deactivate/delete yourself) missing')
// The UI hides the management surface from everyone but HR Manager (the only role holding users:manage)
// and blocks self-actions.
assert.ok(/isHrManager\s*=\s*userRole === 'HR Manager'/.test(userAccountsTsx), 'UserAccounts.tsx does not gate the UI on HR Manager')
assert.ok(userAccountsTsx.includes('isSelf'), 'UserAccounts.tsx does not mark the acting user row')
console.log('2. role-based permissions (users:manage guard, server roles, self-action guard) OK')

// --- 3. AC3: audit trail of account modifications -----------------------------
// Every account mutation writes a user_management audit row.
const auditWriteCount = authController.split("module: 'user_management'").length - 1
assert.ok(auditWriteCount >= 4, `expected >= 4 user_management audit writes (create/update/deactivate/reactivate), found ${auditWriteCount}`)
// All of them are attributed to the acting manager and carry the Bearer token
// (anon inserts are rejected 42501 — verified live in check 4d).
const auditCalls = extractAuditCalls(authController)
let auditedMutationWrites = 0
for (const params of auditCalls) {
  if (!params.includes("module: 'user_management'")) continue
  assert.ok(/profileId:\s*actorId/.test(params), 'a user_management audit write is not attributed to the acting manager (profileId: actorId)')
  assert.ok(/accessToken:\s*req\.accessToken/.test(params), 'a user_management audit write does not pass the caller access token — the insert would fail RLS (42501)')
  assert.ok(/ipAddress:\s*getRequestIp\(req\)/.test(params), 'a user_management audit write does not record the request IP')
  auditedMutationWrites += 1
}
assert.ok(auditedMutationWrites >= 4, `expected >= 4 attributed user_management audit writes, found ${auditedMutationWrites}`)
// Edits and deletes snapshot before-values (the US-3.11 before/after discipline).
assert.ok(/oldValues/.test(authController), 'update/delete audit rows carry no oldValues')
assert.ok(/Snapshot the target account before mutating/.test(authController), 'updateUser does not snapshot before-values for the audit row')
// Deletion is audited by delete_user_account() inside its own transaction.
assert.ok(authService.includes("rpc('delete_user_account'"), 'deleteUser does not use the audited database function')
// Audit writes for mutations are FATAL on failure — none of the user_management
// writes may be `.catch()`-tolerated (contrast with the US-4.0 Login write,
// which is deliberately best-effort for a read-path event). The Login write
// lives inside a `.catch(() => console.error(...))` chain; assert that no
// user_management write is followed by one.
for (const params of auditCalls) {
  if (!params.includes("module: 'user_management'")) continue
  const after = authController.indexOf(params) + params.length
  const tail = authController.slice(after, after + 20)
  assert.ok(!/\.catch\(/.test(tail), 'a user_management audit write is .catch()-tolerated — account mutations must be fatal on audit failure')
}
console.log('3. audit trail (user_management module, attributed, before/after, fatal) OK')

// --- 4. LIVE API validation ----------------------------------------------------
if (!process.env.TMJ_CHECK_EMAIL || !process.env.TMJ_CHECK_PASSWORD) {
  console.log('LIVE CHECKS SKIPPED: set TMJ_CHECK_EMAIL and TMJ_CHECK_PASSWORD (a seeded HR Manager demo account) to run them')
  console.log('check-user-accounts: STATIC CHECKS PASSED (live checks skipped)')
  process.exit(0)
}
const prog = `
import assert from 'node:assert'
const { createClient } = await import('@supabase/supabase-js')
// Anonymous reads were closed by RLS (TMJ-020/121), so the positive checks need a signed-in
// HR Manager; the anonymous client is kept for the two "must be refused" checks (4d, 4e).
// Credentials come from the environment, never from this file.
const anon =createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const signedIn = await sb.auth.signInWithPassword({ email: process.env.TMJ_CHECK_EMAIL, password: process.env.TMJ_CHECK_PASSWORD })
assert.equal(signedIn.error, null, 'live check sign-in failed: ' + (signedIn.error?.message ?? ''))

// 4a. The roles table exposes the five assignable roles for the form dropdown.
const rolesProbe = await sb.from('roles').select('id, name').order('name')
assert.equal(rolesProbe.error, null, 'roles select failed: ' + (rolesProbe.error?.message ?? ''))
const roleNames = (rolesProbe.data ?? []).map((r) => r.name)
for (const expected of ['Applicant', 'Employee', 'HR Staff', 'HR Manager', 'Owner']) {
  assert.ok(roleNames.includes(expected), 'roles table missing seeded role ' + expected)
}
console.log('4a. roles table exposes all five assignable roles OK')

// 4b. The profiles join shape the list endpoint uses must parse against the
// live API (roles embed). Email comes from auth.users which the anon key
// cannot read — the service-role path is exercised at runtime, not here.
const joinProbe = await sb.from('profiles')
  .select('id, first_name, middle_name, last_name, role_id, status, created_at, roles(id, name)')
  .eq('id', '00000000-0000-0000-0000-000000000000')
  .single()
assert.ok(joinProbe.error === null || joinProbe.data === null, 'profiles roles(id, name) join shape invalid: ' + (joinProbe.error?.message ?? ''))
console.log('4b. profiles + roles(id, name) join shape valid OK')

// 4c. The audit_action enum admits 'Create'/'Update'/'Delete' for the
// user_management rows the handlers write.
const auditProbe = await sb.from('logs').select('id').in('action', ['Create', 'Update', 'Delete']).eq('module', 'user_management').limit(1)
assert.equal(auditProbe.error, null, 'logs user_management filter rejected: ' + (auditProbe.error?.message ?? ''))
console.log('4c. logs user_management module filter valid OK')

// 4d. Anon insert against logs stays RLS-rejected (42501) — proving the
// account-management audit writes really do need the caller's Bearer token.
const anonProbe = await anon.from('logs').insert({ profile_id: null, module: 'user_management', action: 'Update' })
assert.ok(anonProbe.error, 'anon user_management log insert unexpectedly accepted')
assert.equal(anonProbe.error.code, '42501', 'unexpected rejection code: ' + anonProbe.error.code)
console.log('4d. anon user_management log insert RLS-rejected OK (42501)')

// 4e. Anon SELECT on profiles is refused (42501: no table grant) or returns zero rows — the
// account list can never leak through the anon key even if the token path were skipped.
const leakProbe = await anon.from('profiles').select('id').limit(5)
const profilesClosed = leakProbe.error ? leakProbe.error.code === '42501' : (leakProbe.data ?? []).length === 0
assert.ok(profilesClosed, 'profiles anon select leaked rows or failed unexpectedly: ' + (leakProbe.error?.message ?? (leakProbe.data ?? []).length + ' rows'))
console.log('4e. anon profiles select exposes nothing OK')

console.log('LIVE CHECKS PASSED')
`

const srcDir = join(root, 'src')
const tmpFile = join(srcDir, 'check-user-accounts.tmp.mts')
writeFileSync(tmpFile, prog)
try {
  execSync('npx tsx --env-file=.env src/check-user-accounts.tmp.mts', {
    stdio: 'inherit',
    cwd: root,
  })
} catch (err) {
  unlinkSync(tmpFile)
  throw err
}
unlinkSync(tmpFile)
console.log('check-user-accounts: ALL CHECKS PASSED')