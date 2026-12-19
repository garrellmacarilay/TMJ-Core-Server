import assert from 'node:assert/strict'
import { test } from 'node:test'
import ExcelJS from 'exceljs'
import {
  buildEmployeeTemplate,
  createEmployeeImportService,
  IMPORT_COLUMNS,
  parseEmployeeWorkbook,
} from './employee-import'

const HEADERS = IMPORT_COLUMNS.map((c) => c.header)

/** A workbook buffer: the given header row, then the data rows (cells may be strings, numbers or Dates). */
async function workbook(rows: unknown[][], headers: string[] = HEADERS): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Employees')
  ws.addRow(headers)
  for (const r of rows) ws.addRow(r)
  return Buffer.from(await wb.xlsx.writeBuffer())
}
const row = (over: Record<string, unknown> = {}) => {
  const base: Record<string, unknown> = {
    'Employee No': 'E-001', 'First Name': 'Ana', 'Middle Name': 'M', 'Last Name': 'Cruz', 'Client Factory': 'Acme',
    Position: 'Packer', Department: 'Line 1', Status: 'Regular', 'Date Hired': '2026-01-05', 'Contract Start': '2026-01-05',
    'Contract End': '2026-12-31', SSS: '123456789', PhilHealth: '123456789012', 'Pag-IBIG': '123456789012', TIN: '123456789-123',
  }
  return HEADERS.map((h) => ({ ...base, ...over })[h] ?? null)
}
const SSS = '123456789'

test('a clean sheet becomes import rows keyed by the database field names', async () => {
  const parsed = await parseEmployeeWorkbook(await workbook([row()]))
  assert.deepEqual(parsed.errors, [])
  assert.deepEqual(parsed.rows[0], {
    row: 2, employee_no: 'E-001', first_name: 'Ana', middle_name: 'M', last_name: 'Cruz', client_factory: 'Acme',
    position: 'Packer', department: 'Line 1', status: 'Regular', date_hired: '2026-01-05', contract_start: '2026-01-05',
    contract_end: '2026-12-31', sss: '123456789', philhealth: '123456789012', pagibig: '123456789012', tin: '123456789-123',
  })
})

test('headings match loosely, other columns are ignored and reported, blank rows are skipped', async () => {
  const buf = await workbook(
    [['E-1', 'Ana', 'Cruz', 'Acme', 'x'], [null, null, null, null, null], ['E-2', 'Ben', 'Diaz', 'Acme', 'y']],
    ['employee no.', 'FIRST NAME', 'last_name', 'Client Factory', 'Nickname'],
  )
  const parsed = await parseEmployeeWorkbook(buf)
  assert.deepEqual(parsed.rows.map((r) => [r.row, r.employee_no, r.first_name, r.last_name]), [[2, 'E-1', 'Ana', 'Cruz'], [4, 'E-2', 'Ben', 'Diaz']])
  assert.deepEqual(parsed.ignoredColumns, ['Nickname'])
  assert.equal(parsed.rows[0].sss, null, 'a column that is not in the sheet is null, so the stored value is left alone')
})

test('Excel date cells and yyyy-mm-dd text both work; anything else is a row error', async () => {
  const ok = await parseEmployeeWorkbook(await workbook([row({ 'Date Hired': new Date(Date.UTC(2026, 2, 9)), 'Contract Start': '2026-03-09' })]))
  assert.equal(ok.rows[0].date_hired, '2026-03-09')
  assert.equal(ok.rows[0].contract_start, '2026-03-09')

  const bad = await parseEmployeeWorkbook(await workbook([row({ 'Date Hired': '5 Jan 2026', 'Contract End': 46000 })]))
  assert.deepEqual(bad.errors.map((e) => e.message), [
    'Date Hired must be an Excel date or written as yyyy-mm-dd.',
    'Contract End must be an Excel date or written as yyyy-mm-dd.',
  ])
  assert.equal(bad.rows[0].date_hired, null)
})

test('ID numbers: numbers and text are accepted, wrong formats are rejected without echoing the value', async () => {
  const ok = await parseEmployeeWorkbook(await workbook([row({ SSS: 123456789, TIN: '123456789-123', 'Pag-IBIG': ' 1234 5678 9012 ' })]))
  assert.equal(ok.rows[0].sss, '123456789')
  assert.equal(ok.rows[0].pagibig, '123456789012')

  const bad = await parseEmployeeWorkbook(await workbook([row({ SSS: '12-34', PhilHealth: 99, TIN: '123456789' })]))
  assert.equal(bad.errors.length, 3)
  for (const e of bad.errors) {
    assert.equal(e.row, 2)
    assert.doesNotMatch(e.message, /12-34|\b99\b|123456789/, 'the value must not appear in the message')
  }
  assert.match(bad.errors[0].message, /^SSS must be 9 or 10 digits/)
  assert.equal(bad.rows[0].sss, null, 'an invalid number is left out of the row sent to the database')
})

test('name cells with digits, symbols or markup are row errors (SCRUM-28)', async () => {
  const bad = await parseEmployeeWorkbook(await workbook([row({ 'First Name': 'Ju4n!', 'Last Name': '<b>Cruz</b>' })]))
  assert.deepEqual(bad.errors.map((e) => e.message), [
    'First Name: Names may contain only letters, spaces, periods, apostrophes and hyphens.',
    'Last Name: Names may contain only letters, spaces, periods, apostrophes and hyphens.',
  ])
})

test('files that are not workable are refused with a clear message', async () => {
  const cases: Array<[Buffer, RegExp]> = [
    [Buffer.from('Employee No,First Name\nE-1,Ana\n'), /not an \.xlsx file/],
    [Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]), /could not be read/],
    [await workbook([row()], ['Name', 'Role']), /including "Employee No"/],
    [await workbook([]), /no worker rows/],
  ]
  for (const [buf, message] of cases) {
    await assert.rejects(parseEmployeeWorkbook(buf), (err: any) => err.status === 400 && message.test(err.message))
  }
})

test('more than 1000 worker rows is refused', async () => {
  const many = Array.from({ length: 1001 }, (_, i) => row({ 'Employee No': `E-${i}` }))
  await assert.rejects(parseEmployeeWorkbook(await workbook(many)), (err: any) => err.status === 400 && /at most 1000/.test(err.message))
})

/** A fake database function that records its calls and returns canned results. */
function fakeRpc(result: { data?: any; error?: { message?: string; code?: string } | null }) {
  const calls: Array<Record<string, unknown>> = []
  return { calls, rpc: async (fn: string, args: Record<string, unknown>) => { assert.equal(fn, 'import_employees'); calls.push(args); return { data: result.data ?? null, error: result.error ?? null } } }
}
const base = { filename: 'staff.xlsx', actorId: 'actor-1', ipAddress: '10.0.0.1' }

test('commit sends the parsed rows with the actor, file name, checksum and IP, and reports the counts', async () => {
  const fake = fakeRpc({ data: { ok: true, committed: true, created: 1, updated: 0, unchanged: 0 } })
  const buffer = await workbook([row()])
  const out = await createEmployeeImportService({ rpc: fake.rpc }).run({ ...base, buffer, commit: true })
  assert.equal(out.ok, true)
  assert.equal(out.committed, true)
  assert.equal(out.created, 1)
  assert.match(out.sha256, /^[0-9a-f]{64}$/)
  const call = fake.calls[0] as any
  assert.equal(call.p_commit, true)
  assert.equal(call.p_actor, 'actor-1')
  assert.equal(call.p_filename, 'staff.xlsx')
  assert.equal(call.p_sha256, out.sha256)
  assert.equal(call.p_ip, '10.0.0.1')
  assert.equal(call.p_rows.length, 1)
})

test('a sheet with unreadable cells is never committed, and its problems are merged with the database ones in row order', async () => {
  const fake = fakeRpc({ data: { ok: false, committed: false, errors: [{ row: '3', employee_no: 'E-002', message: 'Client Factory is not in the client master list.' }] } })
  const buffer = await workbook([row({ SSS: 'bad' }), row({ 'Employee No': 'E-002' })])
  const out = await createEmployeeImportService({ rpc: fake.rpc }).run({ ...base, buffer, commit: true })
  assert.equal((fake.calls[0] as any).p_commit, false, 'the database is only asked for a preview')
  assert.equal(out.ok, false)
  assert.equal(out.committed, false)
  assert.deepEqual(out.errors.map((e) => e.row), [2, 3])
  assert.equal(out.error_count, 2)
})

test('a commit must be for the same file that was previewed', async () => {
  const fake = fakeRpc({ data: {} })
  const buffer = await workbook([row()])
  await assert.rejects(
    createEmployeeImportService({ rpc: fake.rpc }).run({ ...base, buffer, commit: true, expectedSha256: 'a'.repeat(64) }),
    (err: any) => err.status === 409 && err.code === 'IMPORT_FILE_CHANGED',
  )
  assert.equal(fake.calls.length, 0, 'nothing reaches the database')
})

test('database refusals map to safe messages and never echo row data', async () => {
  const buffer = await workbook([row()])
  const run = (error: { message: string; code: string }) =>
    createEmployeeImportService({ rpc: fakeRpc({ error }).rpc }).run({ ...base, buffer, commit: true })
  await assert.rejects(run({ message: 'Not allowed to import worker records', code: '42501' }), (e: any) => e.status === 403)
  await assert.rejects(run({ message: 'The file has more than 1000 rows', code: '22023' }), (e: any) => e.status === 400 && /1000 rows/.test(e.message))
  await assert.rejects(
    run({ message: `duplicate key value violates unique constraint (sss ${SSS})`, code: '23505' }),
    (e: any) => e.status === 500 && e.code === 'IMPORT_FAILED' && !e.message.includes(SSS),
  )
})

test('at most 200 problems are listed but the count stays exact', async () => {
  const errors = Array.from({ length: 250 }, (_, i) => ({ row: String(i + 2), employee_no: `E-${i}`, message: 'x' }))
  const out = await createEmployeeImportService({ rpc: fakeRpc({ data: { ok: false, errors } }).rpc }).run({ ...base, buffer: await workbook([row()]), commit: false })
  assert.equal(out.errors.length, 200)
  assert.equal(out.error_count, 250)
})

test('the template has the import headings, Text formats for numbers, a status list and instructions', async () => {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load((await buildEmployeeTemplate()) as unknown as ArrayBuffer)
  const sheet = wb.getWorksheet('Employees')!
  assert.deepEqual((sheet.getRow(1).values as unknown[]).slice(1), HEADERS)
  assert.equal(sheet.getColumn(12).numFmt, '@')
  assert.equal(sheet.getColumn(1).numFmt, '@')
  assert.equal(sheet.getColumn(9).numFmt, 'yyyy-mm-dd')
  assert.deepEqual(sheet.getCell(2, 8).dataValidation.formulae, ['"Trainee,Regular"'])
  assert.ok(wb.getWorksheet('Instructions'))
  // The template parses as "no worker rows" rather than as invalid.
  await assert.rejects(parseEmployeeWorkbook(await buildEmployeeTemplate()), (err: any) => /no worker rows/.test(err.message))
})
