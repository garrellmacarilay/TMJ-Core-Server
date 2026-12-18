import assert from 'node:assert/strict'
import { test } from 'node:test'
import { staffRecordPatch } from '../services/staff-record.schema'

test('Staff corrections accept changed fields only and reject malformed IDs and ownership changes', () => {
  const id = 'f99f72bc-850d-4ba9-a241-68c63b44fa0b'
  assert.ok(staffRecordPatch.safeParse({
    educational_background: [{ id, graduated: false }], personal_information: { number_of_children: 0 },
    government_identifiers: { tin_number: '123456789-000' }, deployment: { id, contract_end: null },
  }).success)
  for (const patch of [
    {}, { profile: { role_id: id } }, { personal_information: { profile_id: id } },
    { government_identifiers: { sss_number: 'bad' } }, { personal_information: { birth_date: '2024-02-31' } },
    { employment_history: [{ company_name: 'Test' }] }, { educational_background: [{ id, applicant_id: id }] },
    { deployment: { id, status: 'Ended' } }, { employee_id: id }, { profile: { first_name: ' ' } },
  ]) assert.equal(staffRecordPatch.safeParse(patch).success, false)
})
