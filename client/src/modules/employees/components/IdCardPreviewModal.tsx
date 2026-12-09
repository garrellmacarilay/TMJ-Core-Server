import RecordDocumentDialog from './RecordDocumentDialog'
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
      className="relative w-full max-w-[316px] shrink-0 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-sm"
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
  const { data: card, isLoading, error, refetch } = useIdCardPreview(open ? employeeId : null)
  const generation = useGenerateIdCard()
  if (!open || !employeeId) return null

  return (
    <RecordDocumentDialog
      key={employeeId} title="Generate ID Template" onClose={onClose}
      loading={isLoading} error={error?.message || (!card && !isLoading ? 'Unable to load the ID preview.' : undefined)}
      onRetry={() => void refetch()} generate={card ? () => generation.mutateAsync(employeeId) : undefined}
      previewLabel="ID template preview"
      preview={card && <>
        <FrontFace data={card} /><span>Front</span>
        <BackFace data={card} /><span>Back</span>
        <p>{card.card_type === 'Trainee' ? 'Valid until the deployment contract ends.' : 'Valid for one year from issue.'}</p>
      </>}
    >
      <div>
        <span className="field-label">ID Type</span>
        <div className="mt-4 flex gap-2.5" role="group" aria-label="Assigned ID type">
          {(['Trainee', 'Regular'] as const).map(type => (
            <span key={type} aria-current={card?.card_type === type}
              className={`rounded-lg border border-[#e2e8f0] px-4 py-2 text-[13px] font-medium ${card?.card_type === type ? 'bg-[#fee9e0] text-[#b83800]' : 'bg-white'}`}>
              {type}
            </span>
          ))}
        </div>
      </div>
    </RecordDocumentDialog>
  )
}
