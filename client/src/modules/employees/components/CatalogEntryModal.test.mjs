import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const modal = readFileSync(new URL('./CatalogEntryModal.tsx', import.meta.url), 'utf8')
const masterList = readFileSync(new URL('./MasterList.tsx', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/hr.api.ts', import.meta.url), 'utf8')

test('catalog modal validates required names and persists through the catalog API', () => {
  assert.match(modal, /key: 'company_name', label: 'Company name', required: true/)
  assert.match(modal, /key: 'name', label: 'Position name', required: true/)
  assert.match(modal, /is required\./)
  assert.match(modal, /save\.mutate\(/)
  assert.match(modal, /onError: \(err\) => setError\(err\.message\)/)
  assert.match(api, /sendHrMutation\('catalog\/companies', 'POST'/)
  assert.match(api, /catalog\/positions\/\$\{encodeURIComponent\(id\)\}`, 'PATCH'/)
  assert.doesNotMatch(api, /catalog[^\n]*'DELETE'/)
})

test('master list exposes add/edit for factories and a positions tab with activation, never a direct delete', () => {
  assert.match(masterList, /\['employees', 'companies', 'positions'\]/)
  assert.match(masterList, /\+ Add Client Factory/)
  assert.match(masterList, /\+ Add Position/)
  assert.match(masterList, /aria-label=\{`Edit \$\{row\.company_name\}`\}/)
  assert.match(masterList, /values: \{ active: !row\.active \}/)
  assert.doesNotMatch(masterList, />Delete</)
  // HR Staff may only ask for a factory to be deleted, or withdraw that request; the HR Manager decides.
  assert.match(masterList, /action="request"/)
  assert.match(masterList, /action="cancel"/)
  assert.doesNotMatch(masterList, /action="(?:approve|reject|delete)"/)
})
