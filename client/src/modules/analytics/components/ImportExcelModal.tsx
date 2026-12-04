import { useRef, useState } from 'react'
import Modal from '@/shared/components/Modal'
import { downloadEmployeeImportTemplate, validateImportFile } from '@/modules/employees/api/employee-import.api'
import type { ImportOutcome } from '@/modules/employees/api/employee-import.api'
import { useCommitEmployeeImport, usePreviewEmployeeImport } from '@/modules/employees/hooks/useEmployeeImport'

/** Upload arrow used by the Import Excel button and the file picker. */
export function UploadIcon({ className = 'h-[18px] w-[18px]' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M12 4v12" />
      <path d="m7 11 5 5 5-5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </svg>
  )
}

interface ImportExcelModalProps {
  open: boolean
  onClose: () => void
  /** Called after a successful import, with the counts, so the page can confirm it. */
  onImported: (outcome: ImportOutcome) => void
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * HR Staff bulk import of worker records from an Excel file. Two steps, so nothing is written by surprise:
 * "Check file" shows what would be created or updated (or lists the rows with problems), and only then
 * "Import" applies it. The server applies a file completely or not at all.
 */
export default function ImportExcelModal({ open, onClose, onImported }: ImportExcelModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<ImportOutcome | null>(null)
  const [downloading, setDownloading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const check = usePreviewEmployeeImport()
  const commit = useCommitEmployeeImport()
  const busy = check.isPending || commit.isPending

  const reset = () => {
    setFile(null)
    setError(null)
    setPreview(null)
    check.reset()
    commit.reset()
    if (inputRef.current) inputRef.current.value = ''
  }
  const close = () => {
    if (busy) return
    reset()
    onClose()
  }

  const choose = (chosen: File | undefined) => {
    setPreview(null)
    commit.reset()
    if (!chosen) return setFile(null)
    const problem = validateImportFile(chosen)
    setError(problem)
    setFile(problem ? null : chosen)
  }

  const runCheck = () => {
    if (!file) return
    setError(null)
    check.mutate(file, { onSuccess: setPreview, onError: (err) => { setPreview(null); setError(err.message) } })
  }

  const runImport = () => {
    if (!file || !preview) return
    setError(null)
    commit.mutate(
      { file, sha256: preview.sha256 },
      {
        onSuccess: (outcome) => {
          if (!outcome.committed) {
            // The file turned out different from the preview (or the database refused it): show why.
            setPreview(outcome)
            return
          }
          reset()
          onImported(outcome)
        },
        onError: (err) => setError(err.message),
      },
    )
  }

  const downloadTemplate = () => {
    setDownloading(true)
    setError(null)
    downloadEmployeeImportTemplate()
      .catch((err: Error) => setError(err.message))
      .finally(() => setDownloading(false))
  }

  const changes = preview ? preview.created + preview.updated : 0
  const problems = preview && !preview.ok ? preview : null

  return (
    <Modal open={open} onClose={close} labelledBy="tmj-dr-import-title" className="tmj-dr-dialog tmj-dr-import-dialog max-w-[640px] rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div]:p-0 [&>div>div]:mt-0">
      <div className="tmj-dr-import-modal flex flex-col gap-4 bg-white px-8 pb-7 pt-8 font-sans text-[#0d0d0d]">
        <div>
          <h2 id="tmj-dr-import-title" className="text-xl font-medium text-black">Import workers from Excel</h2>
          <p className="mt-1.5 text-sm leading-[1.5] text-[#525252]">
            Add new workers or update existing ones by Employee No. Check the file first; nothing is saved until you import.
            If any row has a problem, nothing is imported.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadTemplate}
          disabled={downloading || busy}
          className="tmj-dr-import-template flex h-10 w-fit items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium hover:bg-[#f8f8f8] disabled:opacity-60"
        >
          <DownloadIcon />
          {downloading ? 'Preparing template…' : 'Download template'}
        </button>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="tmj-dr-import-file" className="text-[13px] font-medium text-black">Excel file (.xlsx, up to 5 MB)</label>
          <div className="flex items-center gap-3">
            <label
              htmlFor="tmj-dr-import-file"
              className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium hover:bg-[#f8f8f8]"
            >
              <UploadIcon className="h-4 w-4" />
              Choose file
            </label>
            <span className="min-w-0 truncate text-[13px] text-[#525252]" data-testid="import-file-name">{file ? file.name : 'No file chosen'}</span>
            <input
              ref={inputRef}
              id="tmj-dr-import-file"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={busy}
              onChange={(event) => choose(event.target.files?.[0])}
              className="sr-only"
            />
          </div>
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-[#b91c1c]">{error}</p>}

        {preview && preview.ignored_columns.length > 0 && (
          <p className="rounded-lg bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]">
            These columns are not part of the template and were ignored: {preview.ignored_columns.join(', ')}.
          </p>
        )}

        {preview && !problems && (
          <div role="status" className="rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-[13px] text-[#166534]">
            {changes === 0
              ? <>The file is valid, but it would change nothing: {plural(preview.unchanged, 'worker is', 'workers are')} already up to date.</>
              : <>
                  The file is valid. Importing will add <strong>{plural(preview.created, 'new worker', 'new workers')}</strong> and
                  update <strong>{plural(preview.updated, 'existing worker', 'existing workers')}</strong>
                  {preview.unchanged > 0 && <> ({plural(preview.unchanged, 'worker is', 'workers are')} already up to date)</>}.
                </>}
          </div>
        )}

        {problems && (
          <div className="flex flex-col gap-2">
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-[13px] font-medium text-[#b91c1c]">
              {plural(problems.error_count, 'problem', 'problems')} found. Nothing was imported. Fix the rows below in Excel and check the file again.
            </p>
            <div className="max-h-[220px] overflow-auto rounded-lg border border-[#e2e8f0]">
              <table className="w-full text-left text-[12px]">
                <thead className="sticky top-0 bg-[#f8f8f8] text-[#525252]">
                  <tr><th className="px-3 py-2 font-medium">Row</th><th className="px-3 py-2 font-medium">Employee No</th><th className="px-3 py-2 font-medium">Problem</th></tr>
                </thead>
                <tbody>
                  {problems.errors.map((item, index) => (
                    <tr key={`${item.row}-${index}`} className="border-t border-[#f0f0f0] align-top">
                      <td className="px-3 py-2">{item.row}</td>
                      <td className="px-3 py-2">{item.employee_no ?? '—'}</td>
                      <td className="px-3 py-2">{item.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {problems.error_count > problems.errors.length && (
              <p className="text-[12px] text-[#525252]">Showing the first {problems.errors.length}. Fix these and check again to see the rest.</p>
            )}
          </div>
        )}

        <div className="tmj-dr-modal-actions flex h-12 w-full gap-3 pt-1">
          <button type="button" onClick={close} disabled={busy} className="tmj-dr-modal-cancel w-[140px] rounded-[10px] text-base font-medium text-[#171717] hover:bg-[#f8f8f8] disabled:opacity-60">Cancel</button>
          {preview && !problems && changes > 0 ? (
            <button type="button" onClick={runImport} disabled={busy} className="tmj-dr-modal-primary flex-1 rounded-[10px] bg-[#f54a00] text-base font-medium text-white hover:bg-[#d63f00] disabled:opacity-60">
              {commit.isPending ? 'Importing…' : `Import ${plural(changes, 'worker', 'workers')}`}
            </button>
          ) : (
            <button type="button" onClick={runCheck} disabled={!file || busy} className="tmj-dr-modal-primary flex-1 rounded-[10px] bg-[#f54a00] text-base font-medium text-white hover:bg-[#d63f00] disabled:opacity-50">
              {check.isPending ? 'Checking…' : preview ? 'Check file again' : 'Check file'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
