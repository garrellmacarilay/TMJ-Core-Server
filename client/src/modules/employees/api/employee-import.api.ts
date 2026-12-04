import { supabase } from '@/shared/config/supabase'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

/** Mirrors the server limits (the server is the authority; these only save a doomed upload). */
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024

export interface ImportRowError { row: number; employee_no: string | null; message: string }
export interface ImportOutcome {
  ok: boolean
  committed: boolean
  created: number
  updated: number
  unchanged: number
  /** Exact number of problems; `errors` lists at most the first 200. */
  error_count: number
  errors: ImportRowError[]
  ignored_columns: string[]
  /** SHA-256 of the file; sent back on commit so only the previewed file can be imported. */
  sha256: string
  filename: string
}

/** Friendly message when a chosen file cannot be imported, or null when it looks fine. */
export function validateImportFile(file: Pick<File, 'name' | 'size'>): string | null {
  if (!/\.xlsx$/i.test(file.name)) return 'Choose an .xlsx file. Older .xls and CSV files are not supported.'
  if (file.size === 0) return 'That file is empty.'
  if (file.size > IMPORT_MAX_BYTES) return 'The file is larger than 5 MB.'
  return null
}

async function bearer(): Promise<Record<string, string>> {
  const token = (await supabase.auth.getSession()).data.session?.access_token
  // No Content-Type: the browser sets the multipart boundary itself.
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function send(path: 'preview' | 'commit', file: File, sha256?: string): Promise<ImportOutcome> {
  const form = new FormData()
  if (sha256) form.append('expected_sha256', sha256)
  form.append('file', file)
  const res = await fetch(`${API_BASE}/employees/import/${path}`, { method: 'POST', headers: await bearer(), body: form })
  const json = await res.json().catch(() => null)
  if (!res.ok || json?.success === false) throw new Error(json?.error || `Request failed (${res.status})`)
  return json.data as ImportOutcome
}

/** Check a file and report what an import would do. Writes nothing. */
export const previewEmployeeImport = (file: File) => send('preview', file)

/** Apply a previewed file, all or nothing. `sha256` is the checksum the preview returned for this same file. */
export const commitEmployeeImport = (file: File, sha256: string) => send('commit', file, sha256)

/** Download the blank .xlsx template through the browser's save dialog. */
export async function downloadEmployeeImportTemplate(): Promise<void> {
  const res = await fetch(`${API_BASE}/employees/import/template`, { headers: await bearer() })
  if (!res.ok) {
    const json = await res.json().catch(() => null)
    throw new Error(json?.error || `Request failed (${res.status})`)
  }
  const url = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = 'tmj-worker-import-template.xlsx'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
