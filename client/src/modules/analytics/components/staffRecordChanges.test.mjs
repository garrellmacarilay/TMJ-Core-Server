import assert from 'node:assert/strict'
import { test } from 'node:test'
import { staffRecordChanges } from './staffRecordChanges.ts'

test('Staff edits submit only changed values and preserve linked IDs, zero, false and explicit clears', () => {
  const source = {
    profile: { first_name: 'Sample' }, personal_information: { address: 'Line 1\r\nLine 2' },
    government_identifiers: { sss_number: '123456789' },
    educational_background: [{ id: 'school', graduated: true }],
    employment_history: [{ id: 'first' }, { id: 'second' }],
    deployment: { id: 'latest', contract_end: '2026-12-01' },
  }
  const form = new FormData()
  form.set('profile.first_name', 'Sample')
  form.set('personal_information.address', 'Line 1\nLine 2')
  form.set('government_identifiers.sss_number', '123456789')
  assert.deepEqual(staffRecordChanges(source, form), {})
  form.set('personal_information.number_of_children', '0')
  form.set('educational_background.0.graduated', 'false')
  form.set('employment_history.1.company_name', 'New Co')
  form.set('deployment.contract_end', '')
  form.set('government_identifiers.sss_number', '')
  assert.deepEqual(staffRecordChanges(source, form), {
    personal_information: { number_of_children: 0 },
    educational_background: [{ id: 'school', graduated: false }],
    employment_history: [{ id: 'second', company_name: 'New Co' }],
    deployment: { id: 'latest', contract_end: null },
    government_identifiers: { sss_number: '' },
  })
})
