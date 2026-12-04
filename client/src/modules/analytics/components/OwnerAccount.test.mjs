import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./OwnerAccount.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./OwnerPortal.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')

test('owner account renders the Figma sections and local assets', () => {
  for (const label of ['My Account', 'Personal Information', 'Emergency Contact', 'Security']) {
    assert.match(source, new RegExp(label))
  }
  assert.match(source, /account-avatar\.png/)
  assert.match(source, /back\.svg/)
  assert.match(source, /role-badge\.svg/)
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
})

test('owner account edits only own name and password; HR-maintained data stays read-only', () => {
  assert.match(source, /authorizedFetch\('\/auth\/me', \{ method: 'PATCH', body: JSON\.stringify\(names\) \}\)/)
  assert.match(source, /signInWithPassword\(\{ email: user\.email, password: passwords\.current \}\)/)
  assert.match(source, /updateUser\(\{ password: passwords\.next \}\)/)
  assert.match(source, /authorizedFetch\('\/change-password', \{ method: 'POST' \}\)/)
  assert.match(source, /passwords\.next\.length < 8/)
  assert.match(source, /\(Managed by HR\)/)
  assert.match(source, /readOnly aria-describedby="owner-account-hr-note"/)
  // No direct table writes from the browser; all persistence goes through the API.
  assert.doesNotMatch(source, /from\(['"](?:profiles|personal_information)['"]\)/)
})

test('owner account uses accessible labels and responsive portal styles', () => {
  assert.match(source, /htmlFor=\{field\.id\}/)
  assert.match(source, /aria-describedby="owner-account-hr-note"/)
  assert.match(source, /aria-label=\{`Back to \$\{roleLabel\} dashboard`\}/)
  assert.match(styles, /\.owner-account__fields/)
  assert.match(styles, /\.owner-account__back:focus-visible/)
})

test('account page is guarded and routed for authenticated non-Applicant roles', () => {
  assert.match(app, /case 'My Account':\s*return 'my-account'/)
  assert.match(app, /if \(view === 'my-account'\)[\s\S]*?return isHrRole \|\| isEmployee[\s\S]*?<OwnerAccount/)
  assert.match(app, /role=\{role as 'Employee' \| 'HR Manager' \| 'HR Staff' \| 'Owner'\}/)
})

test('worker My Account fills HR-managed fields from the employee record, only for Employees', () => {
  const src = readFileSync(new URL('./OwnerAccount.tsx', import.meta.url), 'utf8')
  assert.match(src, /const workerQuery = useWorkerDashboard\(role === 'Employee'\)/)
  assert.match(src, /const workerRecord = role === 'Employee' \? workerQuery\.data : undefined/)
  assert.match(src, /value: workerRecord\?\.employee\?\.employee_no \|\|/)
  assert.match(src, /value: workerRecord\?\.deployment\?\.position \|\|/)
})

test('my account lets a user change and remove their own profile photo', () => {
  assert.doesNotMatch(source, /Profile photo updates are not available/)
  assert.match(source, /useAvatarUrl\(user\.id\)/)
  assert.match(source, /accept="image\/jpeg,image\/png,image\/webp"/)
  // Checked in the browser for a quick message, then again by the server.
  assert.match(source, /validateAvatarFile\(file\)/)
  assert.match(source, /event\.target\.value = ''/)
  assert.match(source, /uploadPhoto\.mutate\(file/)
  assert.match(source, /Your profile photo was updated\./)
  assert.match(source, /Your profile photo was removed\./)
  // Remove only appears when there is a photo; the default avatar stays the fallback.
  assert.match(source, /\{avatarUrl && \(\s*<button[\s\S]*?Remove Photo/)
  assert.match(source, /<UserAvatar src=\{avatarUrl\} fallback=\{`\$\{assetRoot\}\/account-avatar\.png`\}/)
  // Both actions are disabled while a request is in flight.
  assert.match(source, /const photoBusy = uploadPhoto\.isPending \|\| removePhoto\.isPending/)
  assert.match(source, /disabled=\{photoBusy\}/)
  // Photo changes go through the API, never straight to storage or the table.
  assert.doesNotMatch(source, /storage\.from|from\(['"]profiles['"]\)/)
})
