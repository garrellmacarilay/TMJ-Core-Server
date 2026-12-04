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

test('HR Manager and HR Staff can open the archived workers view; every other role is denied', () => {
  assert.match(source, /const ArchivedWorkers = lazy\(\(\) => import\('@\/modules\/analytics\/components\/ArchivedWorkers'\)\)/)
  assert.match(source, /case 'Archived Workers':\s+return 'archived-workers'/)
  const gate = source.match(/if \(view === 'archived-workers'\) \{([\s\S]*?)\n    \}/)?.[1] ?? ''
  assert.match(gate, /role === 'HR Manager' \|\| role === 'HR Staff'/)
  assert.match(gate, /<ArchivedWorkers role=\{role\} user=\{session\.user\}/)
  assert.match(gate, /<AccessDeniedView/)
  assert.doesNotMatch(gate, /Owner|Employee|Applicant/)
})

test('a new sign-in resets the view so workers do not land on Access Denied', () => {
  // The Employee branch renders only on 'landing'; signing in from the login page left view = 'login'.
  assert.match(source, /useEffect\(\(\) => \{\s*setView\('landing'\)\s*\}, \[userId\]\)/)
})

test('signing out clears cached records before the next account signs in', () => {
  assert.match(source, /await supabase\.auth\.signOut\(\)\s*\/\/[^\n]*\n[^\n]*\n\s*queryClient\.clear\(\)/)
})
