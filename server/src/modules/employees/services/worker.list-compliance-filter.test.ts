import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WorkerService } from './worker.service'

const BADGES = ['Compliant', 'Pending', 'At Risk', 'Failed'] as const

const employee = (i: number) => ({
  id: `e${i}`, profile_id: `p${i}`, employee_no: `EMP-${i}`, employment_status: 'Active',
  created_at: `2026-01-${String(i + 1).padStart(2, '0')}`, updated_at: null, archived_at: null, archive_reason: null,
  archiver: null, profiles: { first_name: 'F', middle_name: null, last_name: `L${i}`, status: 'Active' }, deployment: [],
})
const viewRow = (i: number, badge: string) => ({
  employee_id: `e${i}`, total: 1, verified: 0, submitted: 0, missing: 0, expired: 0, expiring_soon: 0, compliance_status: badge,
})

/** Fake caller-token client: employees query (thenable builder that honours range) + the compliance view. */
function fakeClient(opts: { employees: any[]; view: any[]; reportedCount?: number }) {
  const calls = { employeesRange: [] as Array<[number, number]>, viewIn: [] as string[][], viewRange: 0 }
  let range: [number, number] = [0, 0]
  const builder: any = {
    select: () => builder, or: () => builder, eq: () => builder, is: () => builder, not: () => builder, order: () => builder,
    range: (a: number, b: number) => { calls.employeesRange.push([a, b]); range = [a, b]; return builder },
    then: (resolve: (v: unknown) => void) =>
      resolve({ data: opts.employees.slice(range[0], range[1] + 1), error: null, count: opts.reportedCount ?? opts.employees.length }),
  }
  return {
    calls,
    from(table: string) {
      if (table === 'employees') return builder
      return {
        select: () => ({
          in: async (_col: string, ids: string[]) => {
            calls.viewIn.push(ids)
            return { data: opts.view.filter((r) => ids.includes(r.employee_id)), error: null }
          },
          range: async () => { calls.viewRange++; return { data: opts.view, error: null } },
        }),
      }
    },
  }
}

function serviceWith(client: unknown) {
  const service = new WorkerService() as any
  service.hrClient = () => client
  return service as WorkerService
}

// 12 workers; badge cycles Compliant, Pending, At Risk, Failed -> 3 of each.
const employees = Array.from({ length: 12 }, (_, i) => employee(i))
const view = employees.map((_, i) => viewRow(i, BADGES[i % 4]))

test('without a compliance filter the database paginates and the view is read for that page only', async () => {
  const client = fakeClient({ employees, view })
  const result = await serviceWith(client).listDeploymentRecords({ accessToken: 't', limit: 5, offset: 5 })

  assert.deepEqual(client.calls.employeesRange, [[5, 9]])
  assert.deepEqual(client.calls.viewIn, [['e5', 'e6', 'e7', 'e8', 'e9']])
  assert.equal(client.calls.viewRange, 0)
  assert.equal(result.data.length, 5)
  assert.equal(result.count, 12)
})

test('a compliance filter scans everything, filters, then paginates: full pages and a true count', async () => {
  // Failed workers are e3, e7, e11. Page size 2 must give [e3, e7] then [e11], count 3 — not a page-sized sample.
  const first = fakeClient({ employees, view })
  const page1 = await serviceWith(first).listDeploymentRecords({ accessToken: 't', compliance: 'Failed', limit: 2, offset: 0 })
  assert.deepEqual(first.calls.employeesRange, [[0, 4999]])
  assert.equal(first.calls.viewRange, 1)
  assert.deepEqual(page1.data.map((r) => r.employee_id), ['e3', 'e7'])
  assert.equal(page1.count, 3)

  const page2 = await serviceWith(fakeClient({ employees, view })).listDeploymentRecords({ accessToken: 't', compliance: 'Failed', limit: 2, offset: 2 })
  assert.deepEqual(page2.data.map((r) => r.employee_id), ['e11'])
  assert.equal(page2.count, 3)
})

test('the filtered result does not depend on which page the matches happened to fall on', async () => {
  // The old behaviour filtered inside the first page of 5 (e0..e4) and would return only e3. All three must appear.
  const result = await serviceWith(fakeClient({ employees, view })).listDeploymentRecords({ accessToken: 't', compliance: 'Failed', limit: 5, offset: 0 })
  assert.deepEqual(result.data.map((r) => r.employee_id), ['e3', 'e7', 'e11'])
})

test('a compliance filter with no matches returns an empty list and count 0', async () => {
  const noneFailed = employees.map((_, i) => viewRow(i, 'Compliant'))
  const result = await serviceWith(fakeClient({ employees, view: noneFailed })).listDeploymentRecords({ accessToken: 't', compliance: 'Failed' })
  assert.deepEqual(result, { data: [], count: 0 })
})

test('a capped scan fails loudly instead of returning a partial filter', async () => {
  // The database reports 6000 matching workers but the scan only returned 12.
  const client = fakeClient({ employees, view, reportedCount: 6000 })
  await assert.rejects(
    serviceWith(client).listDeploymentRecords({ accessToken: 't', compliance: 'Failed' }),
    /Too many workers to filter by compliance \(6000 > 5000\)/
  )
})
