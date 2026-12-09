import { useEffect, useMemo, useState } from 'react'
import Modal from '@/shared/components/Modal'
import AlertBanner from '@/shared/components/AlertBanner'
import { useIdCardPreview, useGenerateIdCard } from '@/modules/employees/hooks/useHrRecords'
import type { IdCardData } from '@/modules/employees/api/hr.api'

/**
 * US-3.5: Trainee / Regular ID live preview + generation.
 *
 * The preview renders the same auto-populated payload the server uses for the
 * exported PDF, so what HR reviews here is exactly what prints. The two
 * variants are visually distinct: Trainee uses the teal status palette with
 * contract-period validity, Regular uses the agency navy palette with a
 * one-year validity. Generate streams the server-rendered PDF (front + back)
 * and opens it for printing/saving.
 */

interface IdCardPreviewModalProps {
  open: boolean
  employeeId: string | null
  onClose: () => void
}

type DownloadAction = 'print' | 'save'

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const idx = Number(m) - 1
  if (!y || idx < 0 || idx > 11) return iso
  return `${months[idx]} ${Number(d)}, ${y}`
}

/** Theme per card variant — mirrors the server renderer's palettes. */
const THEME = {
  Trainee: { accent: '#088078', band: '#088078', typeLabel: 'TRAINEE' },
  Regular: { accent: '#0f66c7', band: '#0d2c5e', typeLabel: 'REGULAR' },
} as const

function CardFace({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative w-[316px] shrink-0 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-sm"
      style={{ aspectRatio: '86 / 54' }}
    >
      {children}
    </div>
  )
}

function FrontFace({ data }: { data: IdCardData }) {
  const theme = THEME[data.card_type]
  return (
    <CardFace>
      <div className="flex h-full flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between px-4 py-2" style={{ background: theme.band }}>
          <span className="text-[10px] font-semibold tracking-wide text-white">TMJ MANPOWER SERVICES</span>
          <span className="rounded px-1.5 py-0.5 text-[9px] font-bold text-white" style={{ background: theme.accent }}>
            {theme.typeLabel}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-0.5 px-4 py-2">
          <strong className="truncate text-[15px] font-semibold text-[#0d0d0d]">{data.full_name}</strong>
          <span className="text-[10px] text-[#525252]">Employee No. {data.employee_no}</span>
          <div className="mt-1.5 grid grid-cols-[78px_1fr] gap-y-1 text-[9.5px]">
            <span className="font-semibold text-[#525252]">POSITION</span>
            <span className="truncate text-[#0d0d0d]">{data.position || '—'}</span>
            <span className="font-semibold text-[#525252]">DEPARTMENT</span>
            <span className="truncate text-[#0d0d0d]">{data.department || '—'}</span>
            <span className="font-semibold text-[#525252]">CLIENT FACTORY</span>
            <span className="truncate text-[#0d0d0d]">{data.company_name || '—'}</span>
          </div>
        </div>
        <div className="mt-auto flex items-center justify-between px-4 py-1.5 text-[8.5px] font-semibold text-white" style={{ background: theme.accent }}>
          <span>ISSUED: {formatDate(data.issued_date)}</span>
          <span>VALID UNTIL: {formatDate(data.valid_until)}</span>
        </div>
      </div>
    </CardFace>
  )
}

function BackFace({ data }: { data: IdCardData }) {
  const theme = THEME[data.card_type]
  const contact = data.emergency_contact
    ? `${data.emergency_contact}${data.emergency_contact_number ? ` · ${data.emergency_contact_number}` : ''}`
    : '—'
  return (
    <CardFace>
      <div className="flex h-full flex-col gap-1.5 px-4 py-2.5">
        <span className="text-[8.5px] font-bold" style={{ color: theme.accent }}>
          IN CASE OF EMERGENCY
        </span>
        <span className="line-clamp-2 text-[10px] text-[#0d0d0d]">{contact}</span>
        <div className="my-0.5 h-px bg-[#e2e8f0]" />
        <div className="grid grid-cols-[86px_1fr] gap-y-1 text-[9px]">
          <span className="font-semibold text-[#525252]">CONTRACT PERIOD</span>
          <span className="truncate text-[#0d0d0d]">{data.contract_period || '—'}</span>
          <span className="font-semibold text-[#525252]">DATE HIRED</span>
          <span className="truncate text-[#0d0d0d]">{formatDate(data.date_hired)}</span>
          <span className="font-semibold text-[#525252]">ADDRESS</span>
          <span className="line-clamp-2 text-[#0d0d0d]">{data.address || '—'}</span>
        </div>
        <span className="mt-auto text-[9px] font-semibold" style={{ color: theme.accent }}>
          {data.verification_note}
        </span>
        <span className="text-[7.5px] text-[#525252]">
          {data.card_type === 'Trainee' ? 'Trainee ID' : 'Regular ID'} — property of TMJ Manpower Services
        </span>
      </div>
    </CardFace>
  )
}

export default function IdCardPreviewModal({ open, employeeId, onClose }: IdCardPreviewModalProps) {
  const { data: card, isLoading, isError, error } = useIdCardPreview(employeeId)
  const generateMutation = useGenerateIdCard()
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [downloaded, setDownloaded] = useState<DownloadAction | null>(null)

  // Reset the generation state each time the modal (re)opens or the worker
  // changes, so a stale error/success badge never bleeds into the next preview.
  useEffect(() => {
    if (!open) return
    setGenerateError(null)
    setDownloaded(null)
  }, [open, employeeId])


  // The validity summary line under the preview — shows how this variant's
  // expiry was derived (contract end vs issue + 1 year).
  const validityNote = useMemo(() => {
    if (!card) return ''
    return card.card_type === 'Trainee'
      ? 'Trainee IDs expire on the deployment contract end date.'
      : 'Regular IDs are valid for one year from issue.'
  }, [card])

  const handleGenerate = async (action: DownloadAction) => {
    if (!employeeId) return
    setGenerateError(null)
    setDownloaded(null)
    try {
      const result = await generateMutation.mutateAsync(employeeId)
      if (result.success && result.blob) {
        const url = URL.createObjectURL(result.blob)
        const filename = result.filename || `TMJ-${card?.card_type ?? 'ID'}-${card?.employee_no ?? ''}.pdf`
        if (action === 'save') {
          const a = document.createElement('a')
          a.href = url
          a.download = filename
          a.click()
        } else {
          const win = window.open(url, '_blank')
          if (!win) {
            // Popup blocked — fall back to a download so HR still gets the file.
            const a = document.createElement('a')
            a.href = url
            a.download = filename
            a.click()
          }
        }
        // Revoke later so the opened tab/print dialog keeps its source alive.
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
        setDownloaded(action)
      } else {
        setGenerateError(result.error || 'Failed to generate the ID.')
      }
    } catch (e: any) {
      setGenerateError(e?.message || 'Failed to generate the ID.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Generate ID Template"
      description="Preview the auto-populated ID before printing or saving. Generation is recorded in the audit trail."
      className="max-w-3xl"
    >
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
        </div>
      ) : isError || !card ? (
        <AlertBanner variant="error" message={error?.message || 'Failed to load the ID preview.'} />
      ) : (
        <div className="flex flex-col gap-5">
          {/* The ID type follows the worker's employment status on the server, so it is shown, not chosen. */}
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-black">ID Type</span>
            <div className="flex gap-2.5" role="group" aria-label="ID type">
              {(['Trainee', 'Regular'] as const).map((type) => (
                <span
                  key={type}
                  aria-current={card.card_type === type}
                  className={`inline-flex h-9 items-center rounded-lg border px-4 text-[13px] font-medium ${card.card_type === type ? 'border-[#f5d5c7] bg-[#fee9e0] text-[#c2410c]' : 'border-[#e2e8f0] bg-white text-black'}`}
                >
                  {type}
                </span>
              ))}
            </div>
            <span className="text-xs text-[#525252]">{validityNote}</span>
          </div>

          {/* Live preview — front and back faces, auto-populated from the
              validated record, mirroring the exported PDF layout. */}
          <div className="flex flex-wrap items-start justify-center gap-8 pb-8">
            <div className="flex flex-col items-center gap-1.5">
              <FrontFace data={card} />
              <span className="text-[11px] font-medium text-[#525252]">Front</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <BackFace data={card} />
              <span className="text-[11px] font-medium text-[#525252]">Back</span>
            </div>
          </div>

          {(generateError || downloaded) && (
            <AlertBanner
              variant={generateError ? 'error' : 'success'}
              message={
                generateError ||
                (downloaded === 'print'
                  ? 'ID generated and audit-logged. Opening the PDF for printing.'
                  : 'ID generated and audit-logged. The PDF was saved.')
              }
              onDismiss={generateError ? () => setGenerateError(null) : undefined}
            />
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-lg border border-[#e2e8f0] px-4 text-sm font-medium text-[#0d0d0d] hover:bg-[#f8f8f8]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => handleGenerate('save')}
              disabled={generateMutation.isPending}
              className="h-11 rounded-lg border border-[#e2e8f0] bg-white px-4 text-sm font-medium text-[#0d0d0d] hover:bg-[#f8f8f8] disabled:opacity-50"
            >
              {generateMutation.isPending ? 'Generating…' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={() => handleGenerate('print')}
              disabled={generateMutation.isPending}
              className="h-11 rounded-lg bg-[#f54a00] px-4 text-sm font-medium text-white hover:bg-[#d43f00] disabled:opacity-50"
            >
              {generateMutation.isPending ? 'Generating…' : 'Print'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}