import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchGovernmentIdentifiers } from './government-identifiers'

/** Fake caller-token client: canned table row + canned RPC result, records the calls. */
function fakeClient(opts: { row?: any; rowError?: string; rpc?: any; rpcError?: string }) {
  const calls = { table: [] as string[], selected: [] as string[], rpc: [] as Array<[string, unknown]> }
  return {
    calls,
    from(table: string) {
      calls.table.push(table)
      return {
        select(cols: string) {
          calls.selected.push(cols)
          return {
            eq: () => ({
              maybeSingle: async () => ({
                data: opts.row ?? null,
                error: opts.rowError ? { message: opts.rowError } : null,
              }),
            }),
          }
        },
      }
    },
    async rpc(fn: string, args: unknown) {
      calls.rpc.push([fn, args])
      return { data: opts.rpc ?? [], error: opts.rpcError ? { message: opts.rpcError } : null }
    },
  }
}

test('reads IDs only through the RPC and never selects ID columns from the table', async () => {
  const client = fakeClient({
    row: { id: 'g1', employee_id: 'e1' },
    rpc: [{ sss_number: '1234567890', philhealth_number: null, pagibig_number: '123456789012', tin_number: '123-456-789' }],
  })
  const result = await fetchGovernmentIdentifiers(client, 'e1')

  assert.deepEqual(client.calls.rpc, [['get_government_identifiers', { p_employee_id: 'e1' }]])
  assert.deepEqual(client.calls.selected, ['id, employee_id'])
  assert.equal(result.error, null)
  assert.deepEqual(result.data, {
    id: 'g1',
    employee_id: 'e1',
    sss_number: '1234567890',
    philhealth_number: null,
    pagibig_number: '123456789012',
    tin_number: '123-456-789',
  })
})

test('returns null data (not an error) when the employee has no ID row', async () => {
  const result = await fetchGovernmentIdentifiers(fakeClient({ row: null, rpc: [] }), 'e1')
  assert.deepEqual(result, { data: null, error: null })
})

test('surfaces an RPC authorization error without leaking values', async () => {
  const result = await fetchGovernmentIdentifiers(
    fakeClient({ row: { id: 'g1', employee_id: 'e1' }, rpcError: 'Not authorized to read government identifiers' }),
    'e1'
  )
  assert.equal(result.data, null)
  assert.equal(result.error?.message, 'Not authorized to read government identifiers')
})

test('surfaces a table read error', async () => {
  const result = await fetchGovernmentIdentifiers(fakeClient({ rowError: 'boom' }), 'e1')
  assert.equal(result.data, null)
  assert.equal(result.error?.message, 'boom')
})
