import assert from 'node:assert/strict'
import { test } from 'node:test'

// worker.service pulls in the Supabase config, which throws without these.
// The fake client below means nothing is ever sent to them.
process.env.SUPABASE_URL ??= 'http://localhost'
process.env.SUPABASE_ANON_KEY ??= 'test'
const { buildEmployeeSearchFilter, sanitizeOrFilterValue } = require('./worker.service') as typeof import('./worker.service')

/** Fake caller-token client: records each table's or() filter, returns canned rows. */
function fakeClient(rows: Record<string, any[]>) {
  const calls: Record<string, string> = {}
  return {
    calls,
    from(table: string) {
      return {
        select: () => ({
          or(filter: string) {
            calls[table] = filter
            return { limit: async () => ({ data: rows[table] ?? [], error: null }) }
          },
        }),
      }
    },
  }
}

test('sanitizer strips filter-grammar and wildcard characters', () => {
  assert.equal(sanitizeOrFilterValue(' a,b(c)d\\e"f%g*h '), 'abcdefgh')
  assert.equal(sanitizeOrFilterValue('DEMO-EMP-009'), 'DEMO-EMP-009')
})

test('search filter only references employees columns at the top level', async () => {
  const client = fakeClient({
    profiles: [{ id: 'p1' }, { id: 'p2' }],
    deployment: [{ employee_id: 'e1' }, { employee_id: 'e1' }],
  })
  const filter = await buildEmployeeSearchFilter(client, 'Kitchen')
  assert.equal(filter, 'employee_no.ilike.%Kitchen%,profile_id.in.(p1,p2),id.in.(e1)')
  assert.doesNotMatch(filter!, /profiles\.|deployment\./)
  assert.equal(client.calls.profiles, 'first_name.ilike.%Kitchen%,middle_name.ilike.%Kitchen%,last_name.ilike.%Kitchen%')
  assert.equal(client.calls.deployment, 'department.ilike.%Kitchen%,position.ilike.%Kitchen%')
})

test('no related matches falls back to employee_no; empty term means no filter', async () => {
  assert.equal(await buildEmployeeSearchFilter(fakeClient({}), 'DEMO-EMP-009'), 'employee_no.ilike.%DEMO-EMP-009%')
  assert.equal(await buildEmployeeSearchFilter(fakeClient({}), '%,()'), null)
})

test('injection attempt cannot add clauses', async () => {
  const filter = await buildEmployeeSearchFilter(fakeClient({}), 'x%,id.not.is.null')
  assert.equal(filter, 'employee_no.ilike.%xid.not.is.null%')
})
