import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

// The shared Supabase clients are built from these; placeholders keep this file offline.
process.env.SUPABASE_URL = 'http://127.0.0.1:54321'
process.env.SUPABASE_ANON_KEY = 'test-anon-key'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key'

const COMPANY = '3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b'
const DELETED = { status: 409, message: 'This factory has been deleted. Choose another factory.' }
const ACTIONS = ['request', 'cancel', 'approve', 'reject', 'delete'] as const

type DbError = { code: string; message: string } | null

/** Run a controller with the admin client's rpc stubbed; returns the rpc calls and the response. */
async function call(handler: (req: any, res: any, next: any) => unknown, req: Record<string, unknown>, error: DbError = null) {
  const { getSupabaseAdmin } = await import('../../../config/supabaseAdmin.js')
  const rpc: Array<[string, any]> = []
  ;(getSupabaseAdmin() as any).rpc = async (fn: string, args: unknown) => { rpc.push([fn, args]); return { data: null, error } }
  const response = await new Promise<{ status: number; body: any }>((resolve, reject) => {
    const res = { code: 200, status(code: number) { this.code = code; return this }, json(body: unknown) { resolve({ status: this.code, body }) } }
    handler({ headers: {}, socket: {}, hrProfileId: 'actor-1', role: 'HR Staff', params: { id: COMPANY }, ...req }, res, reject)
  })
  return { rpc, ...response }
}

async function run(action: (typeof ACTIONS)[number], req: Record<string, unknown> = {}, error: DbError = null) {
  const { factoryDeletion } = await import('../controllers/factory-deletion.controller.js')
  return call(factoryDeletion(action), req, error)
}

test('each action passes the session actor, factory, action and trimmed reason to the database', async () => {
  for (const action of ACTIONS) {
    const needsReason = action === 'request' || action === 'delete'
    // cancel, approve and reject arrive without a body.
    const body = needsReason ? { reason: '  Closed down ', p_actor: 'forged' } : undefined
    const { rpc, status, body: sent } = await run(action, { body })
    assert.equal(status, 200, action)
    assert.equal(sent.success, true)
    assert.equal(rpc.length, 1)
    assert.equal(rpc[0][0], 'manage_factory_deletion')
    const { p_ip, ...args } = rpc[0][1]
    assert.deepEqual(args, { p_actor: 'actor-1', p_company: COMPANY, p_action: action, p_reason: needsReason ? 'Closed down' : null })
  }
})

test('bad ids, missing reasons and long reasons are refused before the database is called', async () => {
  const cases = [
    await run('approve', { params: { id: 'not-a-uuid' } }),
    ...(await Promise.all((['request', 'delete'] as const).flatMap((action) =>
      [undefined, {}, { reason: '   ' }, { reason: 5 }, { reason: 'x'.repeat(501) }].map((body) => run(action, { body }))))),
  ]
  for (const { status, rpc, body } of cases) {
    assert.equal(status, 400)
    assert.equal(rpc.length, 0)
    assert.equal(body.success, false)
  }
  assert.match((await run('request')).body.error, /reason is required/i)
})

test('database error codes become clear responses and unknown errors leak nothing', async () => {
  const expected: Array<[string, number, RegExp]> = [
    ['TM001', 409, /^This factory still has active workers\. Reassign or archive them first\.$/],
    ['TM002', 409, /^This deletion request has changed\. Reload and try again\.$/],
    ['P0002', 404, /^This factory was not found or is already deleted\.$/],
    ['42501', 403, /./],
    ['22023', 400, /./],
    ['XX000', 500, /./],
  ]
  for (const action of ACTIONS) {
    for (const [code, status, message] of expected) {
      const result = await run(action, { body: { reason: 'Closed' } }, { code, message: 'secret detail' })
      assert.equal(result.status, status, `${action} ${code}`)
      assert.match(result.body.error, message)
      assert.doesNotMatch(JSON.stringify(result.body), /secret detail/)
    }
  }
})

test('a staff correction onto a deleted factory is a 409', async () => {
  const { correctStaffRecord } = await import('../controllers/staff-record.controller.js')
  const body = { deployment: { id: COMPANY, company_id: COMPANY } }
  const result = await call(correctStaffRecord, { body }, { code: 'TM003', message: 'x' })
  assert.equal(result.status, DELETED.status)
  assert.equal(result.body.error, DELETED.message)
})

test('staff request and cancel, admins decide, and both can read the factory list', () => {
  const lines = readFileSync(join(__dirname, 'worker.routes.ts'), 'utf8').split(/\r?\n/)
  for (const action of ACTIONS) {
    const permission = action === 'request' || action === 'cancel' ? 'catalog:manage' : 'catalog:approve'
    assert.ok(lines.includes(
      `workerRouter.post('/employees/master/companies/:id/deletion/${action}', requirePermission('${permission}'), factoryDeletion('${action}'))`
    ), action)
  }
  assert.ok(lines.includes("workerRouter.get('/employees/master/companies', requirePermission('workers:manage'), hrController.clientMasterList)"))
  assert.ok(lines.includes("workerRouter.get('/employees/master/employees', requirePermission('catalog:manage'), hrController.employeeMasterList)"))
})

type Query = { table: string; op: string; columns?: string; values?: any; filters: string[] }

/** Fake PostgREST client: records every query and answers it from `answer`. */
function fakeClient(answer: (q: Query) => { data?: unknown; error?: DbError }) {
  const queries: Query[] = []
  const from = (table: string) => {
    const q: Query = { table, op: 'select', filters: [] }
    queries.push(q)
    const builder: any = new Proxy({}, {
      get: (_target, method: string) => {
        if (method === 'then') return (resolve: (v: unknown) => void) => resolve({ data: null, error: null, count: null, ...answer(q) })
        return (...args: any[]) => {
          if (method === 'select') q.columns = args[0]
          else if (method === 'insert' || method === 'update') { q.op = method; q.values = args[0] }
          else if (args.length) q.filters.push(`${method}:${args[0]}:${args[1]}`)
          return builder
        }
      },
    })
    return builder
  }
  return { queries, writes: () => queries.filter((q) => q.op !== 'select').map((q) => `${q.op} ${q.table}`), from }
}

async function workerService(client: unknown) {
  const { WorkerService } = await import('../services/worker.service.js')
  const service = new WorkerService() as any
  service.hrClient = () => client
  return service as InstanceType<typeof WorkerService>
}

test('the factory list hides deleted factories and shows who asked for a deletion', async () => {
  const base = { id: 'c1', company_name: 'Seiki', created_at: '2026-01-01', deployment: [] }
  const client = fakeClient(() => ({ data: [
    { ...base, deletion_requested_at: '2026-12-29', deletion_reason: 'Closed', deletion_requester: { first_name: 'Ana', last_name: 'Cruz' } },
    { ...base, id: 'c2', deletion_requested_at: null, deletion_reason: null, deletion_requester: null },
  ] }))
  const { data } = await (await workerService(client)).listClientMaster({ accessToken: 't' })
  assert.ok(client.queries[0].filters.includes('is:archived_at:null'))
  // Two foreign keys point at profiles, so the embed must name one.
  assert.match(client.queries[0].columns!, /profiles!deletion_requested_by\(/)
  assert.deepEqual(data.map((r) => [r.deletion_requested_at, r.deletion_reason, r.deletion_requested_by_name]), [
    ['2026-12-29', 'Closed', 'Ana Cruz'], [null, null, null],
  ])
})

test('the assignment dropdown leaves out deleted factories', async () => {
  const client = fakeClient(() => ({ data: [] }))
  await (await workerService(client)).getDeploymentReference('t')
  const byTable = (table: string) => client.queries.find((q) => q.table === table)!.filters
  assert.ok(byTable('client_companies').includes('is:archived_at:null'))
  assert.ok(!byTable('positions').some((f) => f.includes('archived_at')))
})

const newWorker = {
  accessToken: 't', profileId: 'p1', employeeNo: 'E-1', employmentStatus: 'Trainee' as const, companyId: COMPANY,
  position: 'Packer', department: 'Line 1', contractStart: null, contractEnd: null,
}
const archived = (yes: boolean) => ({ data: { archived_at: yes ? '2026-12-29' : null } })

test('creating a worker at a deleted factory is refused before anything is written', async () => {
  const client = fakeClient((q) => (q.table === 'client_companies' ? archived(true) : { data: { id: 'x' } }))
  await assert.rejects((await workerService(client)).createDeploymentRecord(newWorker), DELETED)
  assert.deepEqual(client.writes(), [])
})

test('a factory deleted while the worker is being created is still a 409', async () => {
  const client = fakeClient((q) => {
    if (q.table === 'client_companies') return archived(false)
    if (q.table === 'deployment') return { error: { code: 'TM003', message: 'x' } }
    return { data: { id: 'x' } }
  })
  await assert.rejects((await workerService(client)).createDeploymentRecord(newWorker), DELETED)
})

test('a failed Add Record never changes the HR user\'s own account (SCRUM-27)', async () => {
  const client = fakeClient((q) => {
    if (q.table === 'client_companies') return archived(false)
    if (q.table === 'deployment') return { error: { code: '23514', message: 'x' } }
    return { data: { id: 'x' } }
  })
  await assert.rejects((await workerService(client)).createDeploymentRecord(newWorker))
  assert.deepEqual(client.writes(), ['insert employees', 'insert deployment'])
})

/** A worker whose current deployment is at COMPANY with the given status. */
const assigned = (status: string, factoryDeleted: boolean, updateError: DbError = null) => fakeClient((q) => {
  if (q.table === 'client_companies') return archived(factoryDeleted)
  if (q.table === 'deployment' && q.op === 'update') return { error: updateError }
  if (q.table === 'deployment' && q.columns === '*') return { data: { id: 'd1', company_id: COMPANY, status } }
  return { data: [{ id: 'd1' }] }
})
const edit = { accessToken: 't', employeeId: 'e1', employmentStatus: 'Regular' as const }

test('moving or reactivating a worker at a deleted factory is refused before the employee row changes', async () => {
  const moved = assigned('Regular', true)
  await assert.rejects((await workerService(moved)).updateDeploymentRecord({ ...edit, companyId: 'other' }), DELETED)
  assert.deepEqual(moved.writes(), [])

  const reactivated = assigned('Ended', true)
  await assert.rejects((await workerService(reactivated)).updateDeploymentRecord({ ...edit, companyId: COMPANY, status: 'Regular' }), DELETED)
  assert.deepEqual(reactivated.writes(), [])

  const raced = assigned('Regular', false, { code: 'TM003', message: 'x' })
  await assert.rejects((await workerService(raced)).updateDeploymentRecord({ ...edit, companyId: 'other' }), DELETED)
})

test('history at a deleted factory stays editable', async () => {
  const client = assigned('Ended', true)
  await (await workerService(client)).updateDeploymentRecord({ ...edit, companyId: COMPANY, status: 'Ended', position: 'Lead' })
  assert.deepEqual(client.writes(), ['update employees', 'update deployment'])
})

test('a deleted factory frees its name and can no longer be edited', async () => {
  const { CatalogService } = await import('../services/catalog.service.js')
  const service = new CatalogService() as any
  const client = fakeClient((q) => ({ data: q.columns === '*' ? { id: COMPANY, archived_at: '2026-12-29' } : [] }))
  service.client = () => client

  await service.assertUniqueName('t', 'client_companies', 'Seiki')
  await service.assertUniqueName('t', 'positions', 'Packer')
  assert.ok(client.queries[0].filters.includes('is:archived_at:null'))
  assert.ok(!client.queries[1].filters.some((f) => f.includes('archived_at')), 'positions has no archived_at column')

  await assert.rejects(service.update('t', 'p1', 'client_companies', COMPANY, { address: 'x' }), { status: 404 })
  assert.deepEqual(client.writes(), [])
})
