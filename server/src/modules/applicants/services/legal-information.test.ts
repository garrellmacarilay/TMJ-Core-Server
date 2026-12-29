import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchApplicantLegalInformation } from './legal-information'

function fakeClient(opts: { row?: any; rpc?: any; rpcError?: string }) {
  const calls = { selected: [] as string[], rpc: [] as Array<[string, unknown]> }
  return {
    calls,
    from: () => ({
      select(cols: string) {
        calls.selected.push(cols)
        return { eq: () => ({ maybeSingle: async () => ({ data: opts.row ?? null, error: null }) }) }
      },
    }),
    async rpc(fn: string, args: unknown) {
      calls.rpc.push([fn, args])
      return { data: opts.rpc ?? [], error: opts.rpcError ? { message: opts.rpcError } : null }
    },
  }
}

test('applicant IDs come only from the RPC; the table read is limited to id columns', async () => {
  const client = fakeClient({
    row: { id: 'l1', applicant_id: 'a1' },
    rpc: [{ sss_number: '1234567890', philhealth_number: '123456789012', pagibig_number: null, tin_number: '123-456-789' }],
  })
  const result = await fetchApplicantLegalInformation(client, 'a1')

  assert.deepEqual(client.calls.rpc, [['get_applicant_legal_information', { p_applicant_id: 'a1' }]])
  assert.deepEqual(client.calls.selected, ['id, applicant_id'])
  assert.deepEqual(result.data, {
    id: 'l1',
    applicant_id: 'a1',
    sss_number: '1234567890',
    pagibig_number: null,
    philhealth_number: '123456789012',
    tin_number: '123-456-789',
  })
})

test('no row yields null data; an RPC error is surfaced', async () => {
  assert.deepEqual(await fetchApplicantLegalInformation(fakeClient({}), 'a1'), { data: null, error: null })
  const denied = await fetchApplicantLegalInformation(
    fakeClient({ row: { id: 'l1', applicant_id: 'a1' }, rpcError: 'Not authorized to read applicant identifiers' }),
    'a1'
  )
  assert.equal(denied.data, null)
  assert.equal(denied.error?.message, 'Not authorized to read applicant identifiers')
})

test('applicant ID writes never use upsert (it would drop corrections once the encrypt trigger is on)', () => {
  const { readFileSync } = require('node:fs') as typeof import('node:fs')
  const { join } = require('node:path') as typeof import('node:path')
  const source = readFileSync(join(__dirname, 'applicant.service.ts'), 'utf8')
  assert.doesNotMatch(source, /applicant_legal_information'\)\s*\.upsert/)
})
