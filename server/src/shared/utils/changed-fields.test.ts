import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { changedFields } from './changed-fields'

const before = {
  profile: { first_name: 'Ana', middle_name: null },
  personal_information: { address: 'Old street', height: 160 },
  educational_background: [{ id: '1', school: 'A', created_at: 'x' }],
}

test('only the names of fields that really change are listed, never their values', () => {
  const fields = changedFields(before, {
    profile: { first_name: 'Ana', middle_name: '' },
    personal_information: { address: 'New street', height: '160' },
    legal_information: { sss_number: '34-1234567-8' },
    employment_history: undefined,
  })
  assert.deepEqual(fields, ['personal_information.address', 'legal_information.sss_number'])
})

test('a list section is named when a row is edited, added or removed', () => {
  const list = (rows: unknown[]) => changedFields(before, { educational_background: rows })
  assert.deepEqual(list([{ id: '1', school: 'A' }]), [])
  for (const rows of [[{ id: '1', school: 'B' }], [{ id: '1', school: 'A' }, { school: 'C' }], []]) {
    assert.deepEqual(list(rows), ['educational_background'])
  }
})

test('an application correction logs the record and field names only', () => {
  const service = readFileSync(join(__dirname, '../../modules/applicants/services/applicant.service.ts'), 'utf8')
  const update = service.split('async updateApplicationData(')[1].split('async decideApplication(')[0]
  const audit = update.split('writeAuditLog(')[1]
  assert.match(update, /const correctedFields = changedFields\(before, \{/)
  assert.match(audit, /changed_fields: correctedFields,/)
  assert.doesNotMatch(audit, /oldValues|\.\.\./)
})
