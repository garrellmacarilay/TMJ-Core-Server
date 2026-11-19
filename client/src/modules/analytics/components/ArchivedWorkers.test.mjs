import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const archivedSource = readFileSync(new URL('./ArchivedWorkers.tsx', import.meta.url), 'utf8')
const deploymentSource = readFileSync(new URL('./DeploymentRecords.tsx', import.meta.url), 'utf8')

test('HR Manager deployment records exposes archived workers navigation', () => {
  assert.match(deploymentSource, /userRole === 'HR Manager'/)
  assert.match(deploymentSource, /onNavigate\('Archived Workers'\)/)
  assert.match(deploymentSource, /View Archived Workers/)
  assert.match(deploymentSource, /archived-workers-4041\/archive\.svg/)
})

test('archived workers renders truthful read-only archive data', () => {
  assert.match(archivedSource, /record\.profile\?\.status === 'Inactive'/)
  assert.match(archivedSource, /record\.status === 'Ended'/)
  assert.match(archivedSource, /No archived workers found\./)
  assert.match(archivedSource, /no approved restore endpoint exists/)
  assert.doesNotMatch(archivedSource, /useMutation|archiveHrRecord|\bfetch\(/)
})

test('archived workers page keeps native navigation and table semantics', () => {
  assert.match(archivedSource, /aria-label="Back to Deployment Records"/)
  assert.match(archivedSource, /<table/)
  assert.match(archivedSource, /<th scope="col"/)
  assert.match(archivedSource, /aria-live="polite"/)
})
