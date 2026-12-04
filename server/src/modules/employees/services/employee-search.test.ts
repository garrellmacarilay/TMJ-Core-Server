import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { employeeSearchFilter } from './employee-search'

/** Fake caller-token client: canned rows per table, records every .or() filter it receives. */
function fakeClient(rows: { profiles?: any[]; deployment?: any[]; errors?: Record<string, string> }) {
  const ors: Record<string, string> = {}
  return {
    ors,
    from: (table: string) => ({
      select: () => ({
        or: (filter: string) => {
          ors[table] = filter
          return { limit: async () => ({ data: (rows as any)[table] ?? [], error: rows.errors?.[table] ? { message: rows.errors[table] } : null }) }
        },
      }),
    }),
  }
}

test('matches employee no directly and folds in the profile and deployment matches by id', async () => {
  const client = fakeClient({
    profiles: [{ id: 'p1' }, { id: 'p2' }],
    deployment: [{ employee_id: 'e1' }, { employee_id: 'e1' }, { employee_id: 'e2' }],
  })
  const filter = await employeeSearchFilter(client, 'ana')
  assert.equal(filter, 'employee_no.ilike.%ana%,profile_id.in.(p1,p2),id.in.(e1,e2)')
  // Each lookup runs on its own table, so no embedded-table column appears in a filter.
  assert.equal(client.ors.profiles, 'first_name.ilike.%ana%,middle_name.ilike.%ana%,last_name.ilike.%ana%')
  assert.equal(client.ors.deployment, 'department.ilike.%ana%,position.ilike.%ana%')
})

test('with no profile or deployment match only the employee no clause remains', async () => {
  assert.equal(await employeeSearchFilter(fakeClient({}), 'zzz'), 'employee_no.ilike.%zzz%')
})

test('a failed lookup is reported, not swallowed into an empty search', async () => {
  await assert.rejects(employeeSearchFilter(fakeClient({ errors: { profiles: 'boom' } }), 'x'), /boom/)
  await assert.rejects(employeeSearchFilter(fakeClient({ errors: { deployment: 'bang' } }), 'x'), /bang/)
})

const service = readFileSync(join(__dirname, 'worker.service.ts'), 'utf8')

test('no .or() filter in the worker service names columns of an embedded table (PostgREST rejects them)', () => {
  const orCalls = service.match(/\.or\(\s*`[^`]*`/g) ?? []
  assert.ok(orCalls.length > 0)
  for (const call of orCalls) assert.doesNotMatch(call, /(profiles|deployment)\.\w+\.(ilike|eq)/, call)
})

test('the deployment and compliance-alert searches use the shared filter', () => {
  assert.equal((service.match(/employeeSearchFilter\(client,/g) ?? []).length, 2)
})

test('worker detail reads personal information through the profile, which is where its foreign key is', () => {
  assert.match(service, /profiles!profile_id!inner\(first_name, middle_name, last_name,\s+personal_information\(birth_date/)
  assert.doesNotMatch(service, /last_name\),\s+personal_information\(/, 'not embedded directly on employees')
  // applicant_stage_history belongs to applicants, not employees, and the detail never read it.
  const detailSelect = service.split('async getDeploymentRecord')[1]?.split('.eq(\'id\', employeeId)')[0] ?? ''
  assert.doesNotMatch(detailSelect, /applicant_stage_history/)
  assert.match(service, /Array\.isArray\(embeddedInfo\) \? embeddedInfo\[0\] : embeddedInfo/)
})
