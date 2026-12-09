import RecordDocumentDialog from './RecordDocumentDialog'
import StatusPill from './RecordStatusPill'
import { useCoePreview, useGenerateCoe } from '../hooks/useHrRecords'
import type { CoeData, ComplianceBadge } from '../api/hr.api'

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
  compliance?: ComplianceBadge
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
    <div className="mx-auto w-full max-w-[640px] rounded-lg border border-[#e2e8f0] bg-white px-4 py-6 sm:px-6 shadow-sm">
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
        <div className="h-px w-56 max-w-full bg-[#525252]" />
        <p className="mt-1.5 text-xs font-semibold text-[#0d0d0d]">HR MANAGER / ADMINISTRATOR</p>
        <p className="text-[11px] text-[#525252]">TMJ Manpower Services</p>
      </div>
    </div>
  )
}

export default function CoePreviewModal({ open, employeeId, compliance, onClose }: CoePreviewModalProps) {
  const { data: coe, isLoading, error, refetch } = useCoePreview(open ? employeeId : null)
  const generation = useGenerateCoe()
  if (!open || !employeeId) return null

  return (
    <RecordDocumentDialog
      key={employeeId} title="Generate Certificate of Employment" onClose={onClose}
      loading={isLoading} error={error?.message || (!coe && !isLoading ? 'Unable to load the certificate preview.' : undefined)}
      onRetry={() => void refetch()} generate={coe ? () => generation.mutateAsync(employeeId) : undefined}
      previewLabel="Certificate preview" preview={coe && <CoePreviewPaper data={coe} />}
    >
      {coe && <dl>
        <div><dt>Name</dt><dd className="record-document-value">{coe.full_name}</dd></div>
        <div><dt>Position</dt><dd className="record-document-value">{coe.position || 'Not recorded'}</dd></div>
        <div><dt>Date Hired</dt><dd className="record-document-value">{formatDate(coe.date_hired)}</dd></div>
        <div><dt>{compliance ? 'Status' : 'Employment status'}</dt><dd>
          {compliance ? <StatusPill staff type="compliance" value={compliance} /> : <StatusPill staff type="deployment" value={coe.status} />}
        </dd></div>
      </dl>}
    </RecordDocumentDialog>
  )
}
