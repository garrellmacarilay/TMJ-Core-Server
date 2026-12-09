import { useEffect, useState } from 'react'
import Modal from '@/shared/components/Modal'
import AlertBanner from '@/shared/components/AlertBanner'
import { useCoePreview, useGenerateCoe } from '../hooks/useHrRecords'
import type { CoeData } from '../api/hr.api'

/**
 * US-3.6: Certificate of Employment live preview + generation.
 *
 * The preview renders the same auto-populated payload the server uses for the
 * exported PDF, so what HR reviews here is exactly what prints. Generate
 * streams the server-rendered PDF for printing/saving; the generation event is
 * recorded server-side in the audit trail and the generated-documents registry
 * before the response is sent.
 */

interface CoePreviewModalProps {
  open: boolean
  employeeId: string | null
  onClose: () => void
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const idx = Number(m) - 1
  if (!y || idx < 0 || idx > 11) return iso
  return `${months[idx]} ${Number(d)}, ${y}`
}

function CoeRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#eef0f2] py-2 last:border-0">
      <span className="shrink-0 text-xs font-medium text-[#525252]">{label}</span>
      <span className="break-words text-right text-sm text-[#0d0d0d]">{value}</span>
    </div>
  )
}

/** Paper preview — mirrors the server renderer's A4 certificate layout. */
function CoePreviewPaper({ data }: { data: CoeData }) {
  return (
    <div className="mx-auto w-full max-w-[640px] rounded-lg border border-[#e2e8f0] bg-white px-10 py-8 shadow-sm">
      <div className="text-center">
        <h3 className="text-lg font-semibold tracking-wide text-[#0d2c5e]">TMJ MANPOWER SERVICES</h3>
        <p className="text-[11px] text-[#525252]">Deployment and Compliance Tracking System</p>
      </div>

      <h4 className="mt-6 text-center text-base font-bold tracking-wide text-[#0d0d0d]">CERTIFICATE OF EMPLOYMENT</h4>
      <p className="mt-1 text-center text-xs text-[#525252]">Date issued: {formatDate(data.issued_date)}</p>

      <p className="mt-6 text-sm text-[#0d0d0d]">TO WHOM IT MAY CONCERN:</p>

      <p className="mt-3 text-sm leading-relaxed text-[#0d0d0d]">
        This is to certify that <strong>{data.full_name}</strong> is an employee of TMJ MANPOWER SERVICES with the
        following details:
      </p>

      <div className="mt-4">
        <CoeRow label="Employee No." value={data.employee_no} />
        <CoeRow label="Position" value={data.position || '—'} />
        <CoeRow label="Department" value={data.department || '—'} />
        <CoeRow label="Assigned To" value={data.company_name || '—'} />
        <CoeRow label="Employment Status" value={data.status} />
        <CoeRow label="Date Hired" value={formatDate(data.date_hired)} />
        <CoeRow label="Contract Period" value={data.contract_period || '—'} />
      </div>

      <p className="mt-5 text-xs leading-relaxed text-[#525252]">{data.verification_note}</p>

      <div className="mt-12 flex flex-col items-center gap-0.5">
        <div className="h-px w-56 bg-[#525252]" />
        <p className="mt-1.5 text-xs font-semibold text-[#0d0d0d]">HR MANAGER / ADMINISTRATOR</p>
        <p className="text-[11px] text-[#525252]">TMJ Manpower Services</p>
      </div>
    </div>
  )
}

export default function CoePreviewModal({ open, employeeId, onClose }: CoePreviewModalProps) {
  const { data: coe, isLoading, isError, error } = useCoePreview(employeeId)
  const generateMutation = useGenerateCoe()
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  // Reset the generation state each time the modal (re)opens or the worker
  // changes, so a stale error/success badge never bleeds into the next preview.
  useEffect(() => {
    if (!open) return
    setGenerateError(null)
    setSaved(false)
  }, [open, employeeId])

  const handleGenerate = async () => {
    if (!employeeId) return
    setGenerateError(null)
    setSaved(false)
    try {
      const result = await generateMutation.mutateAsync(employeeId)
      if (result.success && result.blob) {
        const url = URL.createObjectURL(result.blob)
        const a = document.createElement('a')
        a.href = url
        a.download = result.filename || `TMJ-COE-${coe?.employee_no ?? ''}.pdf`
        a.click()
        // Revoke later so the browser has time to start the download.
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
        setSaved(true)
      } else {
        setGenerateError(result.error || 'Failed to generate the certificate.')
      }
    } catch (e: any) {
      setGenerateError(e?.message || 'Failed to generate the certificate.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Generate Certificate of Employment"
      description="Preview the auto-populated certificate before saving. Generation is recorded in the audit trail."
      className="max-w-3xl"
    >
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
        </div>
      ) : isError || !coe ? (
        <AlertBanner variant="error" message={error?.message || 'Failed to load the certificate preview.'} />
      ) : (
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([['Name', coe.full_name], ['Position', coe.position || '—'], ['Date Hired', formatDate(coe.date_hired)], ['Status', coe.status]] as const).map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1.5">
                <dt className="text-[13px] font-medium text-black">{label}</dt>
                <dd className="flex h-10 items-center rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm text-[#525252]">{value}</dd>
              </div>
            ))}
          </dl>
          <CoePreviewPaper data={coe} />

          {(generateError || saved) && (
            <AlertBanner
              variant={generateError ? 'error' : 'success'}
              message={
                generateError ||
                'Certificate generated and recorded in the audit trail. Check your downloads for the PDF.'
              }
              onDismiss={generateError ? () => setGenerateError(null) : () => setSaved(false)}
            />
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-[#e2e8f0] bg-white px-4 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f8f8f8]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generateMutation.isPending}
              className="h-10 rounded-lg bg-[#f54a00] px-4 text-[13px] font-medium text-white hover:bg-[#d43f00] disabled:opacity-50"
            >
              {generateMutation.isPending ? 'Generating...' : 'Download PDF'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}