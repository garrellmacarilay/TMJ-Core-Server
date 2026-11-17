import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')

test('authenticated Applicants land on the Online Application Portal', () => {
  assert.match(source, /import \{ useRole \} from '@\/modules\/auth\/hooks\/useRole'/)
  assert.match(source, /useRole\(userId\)/)
  assert.match(source, /loadingRole && !resolvedRole/)
  assert.match(source, /if \(role === 'Applicant'\)/)
  assert.match(source, /<ApplicantApplicationForm user=\{session\.user\} onLogout=\{handleLogout\} \/>/)

  const applicantGate = source.indexOf("if (role === 'Applicant')")
  const managementView = source.indexOf("if (view === 'deployment-records')")
  assert.ok(applicantGate > -1 && applicantGate < managementView)
})
