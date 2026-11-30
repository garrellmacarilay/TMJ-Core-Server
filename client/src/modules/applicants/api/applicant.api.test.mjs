import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./applicant.api.ts', import.meta.url), 'utf8')

test('Applicant API helpers unwrap the server response envelope', () => {
  assert.match(source, /ApiResponse<ApplicantProfile \| null>/)
  assert.match(source, /ApiResponse<SubmitApplicationResponse>/)
  assert.match(source, /ApiResponse<UploadFileResult>/)
  assert.match(source, /ApiResponse<MyApplicationDocument\[\]>/)
  assert.equal((source.match(/return body\.data/g) ?? []).length, 4)
})
