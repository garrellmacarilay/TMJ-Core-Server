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

test('owner account shows authenticated data without inventing persistence', () => {
  assert.match(source, /user\.user_metadata/)
  assert.match(source, /user\.email/)
  assert.match(source, /readOnly/)
  assert.match(source, /disabled/)
  assert.doesNotMatch(source, /updateUser|from\(['"]profiles['"]\)|fetch\(/)
})

test('owner account uses accessible labels and responsive portal styles', () => {
  assert.match(source, /htmlFor=\{field\.id\}/)
  assert.match(source, /aria-describedby="owner-account-readonly-note"/)
  assert.match(source, /aria-label=\{`Back to \$\{roleLabel\} dashboard`\}/)
  assert.match(styles, /\.owner-account__fields/)
  assert.match(styles, /\.owner-account__back:focus-visible/)
})

test('account page is guarded and routed for authenticated non-Applicant roles', () => {
  assert.match(app, /case 'My Account':\s*return 'my-account'/)
  assert.match(app, /if \(view === 'my-account'\)[\s\S]*?return isHrRole \|\| isEmployee[\s\S]*?<OwnerAccount/)
  assert.match(app, /role=\{role as 'Employee' \| 'HR Manager' \| 'HR Staff' \| 'Owner'\}/)
})
