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

test('HR Managers can open the archived workers view', () => {
  assert.match(source, /import ArchivedWorkers from '@\/modules\/analytics\/components\/ArchivedWorkers'/)
  assert.match(source, /case 'Archived Workers':\s+return 'archived-workers'/)
  assert.match(source, /view === 'archived-workers'/)
  assert.match(source, /role === 'HR Manager'/)
  assert.match(source, /<ArchivedWorkers user=\{session\.user\}/)
})

test('a new sign-in resets the view so workers do not land on Access Denied', () => {
  // The Employee branch renders only on 'landing'; signing in from the login page left view = 'login'.
  assert.match(source, /useEffect\(\(\) => \{\s*setView\('landing'\)\s*\}, \[userId\]\)/)
})

test('signing out clears cached records before the next account signs in', () => {
  assert.match(source, /await supabase\.auth\.signOut\(\)\s*\/\/[^\n]*\n[^\n]*\n\s*queryClient\.clear\(\)/)
})
