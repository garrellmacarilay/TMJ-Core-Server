import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./useApplicationForm.ts', import.meta.url), 'utf8')

test('Applicant form state includes the approved profile fields', () => {
  assert.match(source, /blood_type:/)
  assert.match(source, /other_trainings_certifications:/)
  assert.match(source, /level: 'Senior High School'/)
})

test('blank optional education and employment rows are not submitted', () => {
  assert.match(source, /educationEntries\.filter\(\(entry\) => entry\.school\?\.trim\(\)\)/)
  assert.match(source, /employmentEntries\.filter\(\(entry\) => entry\.company_name\.trim\(\)\)/)
})
