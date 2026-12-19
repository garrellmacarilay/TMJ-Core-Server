import { createHash } from 'node:crypto'
import ExcelJS from 'exceljs'
import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import {
  PERSON_NAME,
  PERSON_NAME_MESSAGE,
  validatePagibigNumber,
  validatePhilhealthNumber,
  validateSssNumber,
  validateTinNumber,
} from '../../../shared/utils/validation'

const NAME_KEYS = new Set(['first_name', 'middle_name', 'last_name'])

/** Limits of one import file. The database function enforces the row limit again. */
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024
export const IMPORT_MAX_ROWS = 1000
/** Worksheets with more rows than this are refused before they are read row by row. */
const IMPORT_SCAN_LIMIT = 10_000
/** Responses list at most this many problems; the count is always exact. */
const MAX_REPORTED_ERRORS = 200

type Kind = 'text' | 'date' | 'id'

/** The template columns, in order. `key` is what the database function reads. */
export const IMPORT_COLUMNS = [
  { key: 'employee_no', header: 'Employee No', kind: 'text' },
  { key: 'first_name', header: 'First Name', kind: 'text' },
  { key: 'middle_name', header: 'Middle Name', kind: 'text' },
  { key: 'last_name', header: 'Last Name', kind: 'text' },
  { key: 'client_factory', header: 'Client Factory', kind: 'text' },
  { key: 'position', header: 'Position', kind: 'text' },
  { key: 'department', header: 'Department', kind: 'text' },
  { key: 'status', header: 'Status', kind: 'text' },
  { key: 'date_hired', header: 'Date Hired', kind: 'date' },
  { key: 'contract_start', header: 'Contract Start', kind: 'date' },
  { key: 'contract_end', header: 'Contract End', kind: 'date' },
  { key: 'sss', header: 'SSS', kind: 'id' },
  { key: 'philhealth', header: 'PhilHealth', kind: 'id' },
  { key: 'pagibig', header: 'Pag-IBIG', kind: 'id' },
  { key: 'tin', header: 'TIN', kind: 'id' },
] as const satisfies ReadonlyArray<{ key: string; header: string; kind: Kind }>

type ColumnKey = (typeof IMPORT_COLUMNS)[number]['key']
export type ImportRow = { row: number } & Record<ColumnKey, string | null>
export interface RowError { row: number; employee_no: string | null; message: string }

const ID_RULES: Record<'sss' | 'philhealth' | 'pagibig' | 'tin', { label: string; valid: (v: string) => boolean; hint: string }> = {
  sss: { label: 'SSS', valid: validateSssNumber, hint: '9 or 10 digits' },
  philhealth: { label: 'PhilHealth', valid: validatePhilhealthNumber, hint: '12 digits' },
  pagibig: { label: 'Pag-IBIG', valid: validatePagibigNumber, hint: '12 digits' },
  tin: { label: 'TIN', valid: validateTinNumber, hint: '9 digits, a dash, then 3 digits' },
}

function httpError(status: number, message: string, code?: string) {
  return Object.assign(new Error(message), { status, code })
}

const normalizeHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const HEADER_TO_KEY = new Map<string, ColumnKey>(IMPORT_COLUMNS.map((c) => [normalizeHeader(c.header), c.key]))

/** The plain text of a cell, whatever Excel stored in it (text, number, rich text, formula result, link). */
function cellValue(raw: unknown): string | number | Date | null {
  if (raw === null || raw === undefined) return null
  if (raw instanceof Date) return raw
  if (typeof raw === 'string') return raw.trim() === '' ? null : raw.trim()
  if (typeof raw === 'number') return raw
  if (typeof raw === 'boolean') return raw ? 'TRUE' : 'FALSE'
  if (typeof raw === 'object') {
    const v = raw as Record<string, unknown>
    if ('richText' in v && Array.isArray(v.richText)) return cellValue((v.richText as Array<{ text?: string }>).map((t) => t.text ?? '').join(''))
    if ('result' in v) return cellValue(v.result)
    if ('text' in v) return cellValue(v.text)
    if ('error' in v) return null
  }
  return null
}

function pad(n: number) { return String(n).padStart(2, '0') }

export interface ParsedImport {
  rows: ImportRow[]
  errors: RowError[]
  ignoredColumns: string[]
}

/**
 * Reads the first worksheet of an .xlsx file into import rows and checks what can be checked without the
 * database: cell types, dates and the government ID number formats. An invalid cell is reported and left out
 * of the row (so the database can still report its own problems for the same row). The values of ID numbers
 * never appear in an error message.
 */
export async function parseEmployeeWorkbook(buffer: Buffer): Promise<ParsedImport> {
  // .xlsx is a zip file: refuse anything else (old .xls, macro files renamed, CSV) before parsing it.
  if (buffer.length < 4 || buffer.readUInt32BE(0) !== 0x504b0304) {
    throw httpError(400, 'This is not an .xlsx file. Save the sheet as "Excel Workbook (.xlsx)" and try again.', 'IMPORT_NOT_XLSX')
  }
  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer)
  } catch {
    throw httpError(400, 'The file could not be read as an Excel workbook.', 'IMPORT_UNREADABLE')
  }
  const sheet = workbook.worksheets[0]
  if (!sheet) throw httpError(400, 'The workbook has no worksheet.', 'IMPORT_EMPTY')
  if (sheet.rowCount > IMPORT_SCAN_LIMIT) {
    throw httpError(400, `The sheet has more than ${IMPORT_SCAN_LIMIT} rows. Import at most ${IMPORT_MAX_ROWS} workers at a time.`, 'IMPORT_TOO_MANY_ROWS')
  }

  // Header row: map each recognised column to its position. Unknown columns are ignored and reported.
  const columnOf = new Map<ColumnKey, number>()
  const ignoredColumns: string[] = []
  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const text = cellValue(cell.value)
    if (typeof text !== 'string') return
    const key = HEADER_TO_KEY.get(normalizeHeader(text))
    if (key && !columnOf.has(key)) columnOf.set(key, colNumber)
    else if (!key) ignoredColumns.push(text)
  })
  if (!columnOf.has('employee_no')) {
    throw httpError(400, 'The first row must hold the column headings, including "Employee No". Download the template to see them.', 'IMPORT_NO_HEADER')
  }

  const rows: ImportRow[] = []
  const errors: RowError[] = []
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const sheetRow = sheet.getRow(rowNumber)
    const out = { row: rowNumber } as ImportRow
    let hasData = false
    const problems: string[] = []

    for (const column of IMPORT_COLUMNS) {
      const index = columnOf.get(column.key)
      const value = index ? cellValue(sheetRow.getCell(index).value) : null
      out[column.key] = null
      if (value === null) continue
      hasData = true

      if (column.kind === 'date') {
        if (value instanceof Date && !Number.isNaN(value.getTime())) {
          out[column.key] = `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`
        } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
          out[column.key] = value
        } else {
          problems.push(`${column.header} must be an Excel date or written as yyyy-mm-dd.`)
        }
      } else if (column.kind === 'id') {
        const rule = ID_RULES[column.key as keyof typeof ID_RULES]
        let text: string | null = null
        if (typeof value === 'number') text = Number.isSafeInteger(value) && value >= 0 ? String(value) : null
        else if (typeof value === 'string') text = value.replace(/\s+/g, '')
        if (text === null || !rule.valid(text)) {
          problems.push(`${rule.label} must be ${rule.hint}. Format the column as Text so Excel keeps leading zeros.`)
        } else {
          out[column.key] = text
        }
      } else {
        const text = value instanceof Date ? null : String(value)
        if (text !== null && NAME_KEYS.has(column.key) && !PERSON_NAME.test(text)) {
          problems.push(`${column.header}: ${PERSON_NAME_MESSAGE}`)
        } else {
          out[column.key] = text
        }
      }
    }

    if (!hasData) continue // a fully blank row is skipped, not an error
    rows.push(out)
    for (const message of problems) errors.push({ row: rowNumber, employee_no: out.employee_no, message })
  }

  if (rows.length === 0) throw httpError(400, 'The file has no worker rows under the headings.', 'IMPORT_EMPTY')
  if (rows.length > IMPORT_MAX_ROWS) {
    throw httpError(400, `The file has ${rows.length} rows. Import at most ${IMPORT_MAX_ROWS} workers at a time.`, 'IMPORT_TOO_MANY_ROWS')
  }
  return { rows, errors, ignoredColumns }
}

export interface ImportOutcome {
  ok: boolean
  committed: boolean
  created: number
  updated: number
  unchanged: number
  error_count: number
  errors: RowError[]
  rows: Array<{ row: string; employee_no: string; action: 'create' | 'update' | 'unchanged' }>
  ignored_columns: string[]
  sha256: string
  filename: string
}

type RpcResult = { data: any; error: { message?: string; code?: string } | null }
export interface ImportDeps {
  rpc: (fn: 'import_employees', args: Record<string, unknown>) => PromiseLike<RpcResult>
}

/**
 * HR Staff bulk import of worker records. The route has already required `workers:import`; the database
 * function checks it again and does the writing in a single transaction, so a file is applied completely or
 * not at all. The file itself is never stored: only its name, SHA-256 and counts go to the audit log.
 */
export function createEmployeeImportService(deps: ImportDeps = { rpc: (fn, args) => getSupabaseAdmin().rpc(fn, args) }) {
  return {
    async run(params: {
      buffer: Buffer
      filename: string
      actorId: string
      ipAddress?: string
      commit: boolean
      expectedSha256?: string
    }): Promise<ImportOutcome> {
      const sha256 = createHash('sha256').update(params.buffer).digest('hex')
      if (params.expectedSha256 && params.expectedSha256.toLowerCase() !== sha256) {
        throw httpError(409, 'This file is different from the one that was previewed. Preview it again before importing.', 'IMPORT_FILE_CHANGED')
      }

      const parsed = await parseEmployeeWorkbook(params.buffer)
      // A file with unreadable cells is never written, even if the database would accept the rest.
      const commit = params.commit && parsed.errors.length === 0

      const { data, error } = await deps.rpc('import_employees', {
        p_actor: params.actorId,
        p_rows: parsed.rows,
        p_commit: commit,
        p_filename: params.filename.slice(0, 255),
        p_sha256: sha256,
        p_ip: params.ipAddress ?? null,
      })
      if (error) {
        if (error.code === '42501') throw httpError(403, 'You are not allowed to import worker records.')
        if (error.code === '22023') throw httpError(400, error.message ?? 'The file could not be imported.')
        // Anything else may carry row data in its text: log nothing, say nothing specific.
        throw httpError(500, 'The import failed and nothing was changed. Try again, or contact support if it keeps happening.', 'IMPORT_FAILED')
      }

      const dbErrors: RowError[] = (data?.errors ?? []).map((e: { row: string; employee_no: string | null; message: string }) => ({
        row: Number(e.row),
        employee_no: e.employee_no ?? null,
        message: e.message,
      }))
      const all = [...parsed.errors, ...dbErrors].sort((a, b) => a.row - b.row)

      return {
        ok: all.length === 0,
        committed: all.length === 0 && Boolean(data?.committed),
        created: data?.created ?? 0,
        updated: data?.updated ?? 0,
        unchanged: data?.unchanged ?? 0,
        error_count: all.length,
        errors: all.slice(0, MAX_REPORTED_ERRORS),
        rows: data?.rows ?? [],
        ignored_columns: parsed.ignoredColumns,
        sha256,
        filename: params.filename,
      }
    },
  }
}

export const employeeImportService = createEmployeeImportService()

/** The blank import template: headings, Text formats for numbers that must keep leading zeros, and notes. */
export async function buildEmployeeTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Employees', { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.columns = IMPORT_COLUMNS.map((c) => ({
    header: c.header,
    key: c.key,
    width: Math.max(14, c.header.length + 4),
    style: c.kind === 'date' ? { numFmt: 'yyyy-mm-dd' } : c.kind === 'id' || c.key === 'employee_no' ? { numFmt: '@' } : {},
  }))
  sheet.getRow(1).font = { bold: true }
  const statusColumn = IMPORT_COLUMNS.findIndex((c) => c.key === 'status') + 1
  for (let row = 2; row <= IMPORT_MAX_ROWS + 1; row += 1) {
    sheet.getCell(row, statusColumn).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Trainee,Regular"'] }
  }

  const notes = workbook.addWorksheet('Instructions')
  notes.getColumn(1).width = 110
  ;[
    'TMJ Core worker import',
    '',
    'Fill the "Employees" sheet, one worker per row. Do not rename or reorder the headings.',
    'Employee No is required. A worker whose Employee No already exists is updated; a new Employee No creates a new worker.',
    'For a new worker, First Name, Last Name and Client Factory are required. Status is Trainee or Regular (blank means Trainee).',
    'Client Factory must match a client already in the Master Lists. Dates are Excel dates or yyyy-mm-dd.',
    'A Regular worker needs Date Hired (or a Contract Start).',
    'On an existing worker, a blank cell leaves the stored value unchanged. Nothing is ever cleared or deleted by an import.',
    'SSS: 9 or 10 digits. PhilHealth and Pag-IBIG: 12 digits. TIN: 9 digits, a dash, then 3 digits. Keep these columns formatted as Text.',
    'Archived workers cannot be changed by an import; restore them first.',
    'If any row has a problem, nothing is imported. Fix the rows listed and upload the file again.',
    'The file is not saved by TMJ Core. Delete your copy when you are done, because it holds personal data.',
  ].forEach((line, i) => { notes.getCell(i + 1, 1).value = line })
  notes.getCell(1, 1).font = { bold: true, size: 14 }

  return Buffer.from(await workbook.xlsx.writeBuffer())
}
