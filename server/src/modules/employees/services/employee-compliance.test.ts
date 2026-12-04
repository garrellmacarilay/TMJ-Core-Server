import assert from 'node:assert/strict'
import { test } from 'node:test'
import { complianceFor, fetchEmployeeCompliance } from './employee-compliance'

const viewRow = (id: string, status: string, over: Record<string, number> = {}) => ({
  employee_id: id, total: 2, verified: 1, submitted: 1, missing: 0, expired: 0, expiring_soon: 0, compliance_status: status, ...over,
})

/** Fake caller-token client over the view: records every query, answers by employee id. */
function fakeClient(rows: any[], opts: { error?: string } = {}) {
  const calls = { tables: [] as string[], inChunks: [] as string[][], ranges: [] as Array<[number, number]> }
  return {
    calls,
    from(table: string) {
      calls.tables.push(table)
      return {
        select: () => ({
          in: async (_col: string, ids: string[]) => {
            calls.inChunks.push(ids)
            return opts.error
              ? { data: null, error: { message: opts.error } }
              : { data: rows.filter((r) => ids.includes(r.employee_id)), error: null }
          },
          range: async (from: number, to: number) => {
            calls.ranges.push([from, to])
            return opts.error ? { data: null, error: { message: opts.error } } : { data: rows, error: null }
          },
        }),
      }
    },
  }
}

test('reads only the employee_compliance view and maps counts and badge', async () => {
  const client = fakeClient([viewRow('e1', 'At Risk', { expiring_soon: 1 })])
  const map = await fetchEmployeeCompliance(client, ['e1'])

  assert.deepEqual(client.calls.tables, ['employee_compliance'])
  assert.deepEqual(complianceFor(map, 'e1'), {
    requirements: { total: 2, verified: 1, submitted: 1, missing: 0, expired: 0, expiring_soon: 1 },
    compliance: 'At Risk',
  })
})

test('splits large id lists into chunks of 100 so the URL stays short', async () => {
  const ids = Array.from({ length: 250 }, (_, i) => `e${i}`)
  const client = fakeClient(ids.map((id) => viewRow(id, 'Compliant')))
  const map = await fetchEmployeeCompliance(client, ids)

  assert.deepEqual(client.calls.inChunks.map((c) => c.length), [100, 100, 50])
  assert.equal(map.size, 250)
})

test('without ids it reads the whole readable roster with one ranged query', async () => {
  const client = fakeClient([viewRow('e1', 'Compliant'), viewRow('e2', 'Failed', { expired: 1 })])
  const map = await fetchEmployeeCompliance(client)

  assert.deepEqual(client.calls.ranges, [[0, 4999]])
  assert.equal(complianceFor(map, 'e2').compliance, 'Failed')
})

test('an empty id list makes no query', async () => {
  const client = fakeClient([])
  const map = await fetchEmployeeCompliance(client, [])
  assert.equal(map.size, 0)
  assert.deepEqual(client.calls.tables, [])
})

test('a failed read throws instead of looking like Compliant', async () => {
  await assert.rejects(fetchEmployeeCompliance(fakeClient([], { error: 'boom' }), ['e1']), /Failed to load compliance: boom/)
})

test('an employee the view did not return is an error, not a made-up Compliant', () => {
  assert.throws(() => complianceFor(new Map(), 'e9'), /Compliance data missing for employee e9/)
})
