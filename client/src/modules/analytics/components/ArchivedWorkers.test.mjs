import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const archivedSource = readFileSync(new URL('./ArchivedWorkers.tsx', import.meta.url), 'utf8')
const deploymentSource = readFileSync(new URL('./DeploymentRecords.tsx', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('../../../app/App.tsx', import.meta.url), 'utf8')

test('HR Manager deployment records exposes archived workers navigation', () => {
  assert.match(deploymentSource, /userRole === 'HR Manager'/)
  assert.match(deploymentSource, /onNavigate\('Archived Workers'\)/)
  assert.match(deploymentSource, /View Archived Workers/)
  assert.match(deploymentSource, /archived-workers-4041\/archive\.svg/)
})

test('HR Staff reaches the archived workers page from Records, and the route is open to both archive roles', () => {
  // Staff and Manager both hold workers:archive (server matrix); the client gate now matches it.
  assert.match(deploymentSource, /portalRole === 'HR Staff' && \(\s*<button[\s\S]*?onNavigate\('Archived Workers'\)[\s\S]*?Archived\s*<\/button>/)
  assert.match(deploymentSource, /tmj-dr-archived-button[\s\S]*?Archived\s*<\/button>[\s\S]*?onNavigate\('Master Lists'\)/)
  assert.match(appSource, /view === 'archived-workers'[\s\S]*?role === 'HR Manager' \|\| role === 'HR Staff'[\s\S]*?<ArchivedWorkers role=\{role\}/)
  assert.match(archivedSource, /role: 'HR Manager' \| 'HR Staff'/)
  assert.match(archivedSource, /activePage=\{role === 'HR Manager' \? 'Deployment Records' : 'Records'\}/)
  assert.doesNotMatch(appSource, /view === 'archived-workers'[\s\S]{0,80}role === 'HR Manager'\s*\?\s*<ArchivedWorkers user/)
})

test('archived workers lists server-archived records and restores them for real', () => {
  assert.match(archivedSource, /useHrRecords\(\{ archived: true, limit: 1000 \}\)/)
  assert.doesNotMatch(archivedSource, /record\.profile\?\.status === 'Inactive'|no approved restore endpoint exists/)
  assert.match(archivedSource, /record\.archive_reason/)
  assert.match(archivedSource, /record\.archived_at/)
  assert.match(archivedSource, /record\.archived_by_name/)
  assert.match(archivedSource, /restore\.mutate\(employeeId/)
  assert.match(archivedSource, /No archived workers found\./)
  assert.doesNotMatch(archivedSource, /\bfetch\(/)
})

test('archived workers page keeps native navigation and table semantics', () => {
  assert.match(archivedSource, /aria-label="Back to Deployment Records"/)
  assert.match(archivedSource, /<table/)
  assert.match(archivedSource, /<th scope="col"/)
  assert.match(archivedSource, /aria-live="polite"/)
})
