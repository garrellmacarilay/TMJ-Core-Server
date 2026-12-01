import { useState } from 'react'
import Modal from '@/shared/components/Modal'
import { useExtendHrContract } from '@/modules/employees/hooks/useHrRecords'

interface ExtendContractModalProps {
  worker: { employee_id: string; name: string; company_name: string | null; contract_end: string } | null
  onClose: () => void
  onExtended: (name: string, newEnd: string) => void
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${value}T00:00:00Z`))

/** The day after `value` (YYYY-MM-DD), for the date input's minimum. */
const nextDay = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

/**
 * Extend Contract (Figma 10:5048). Figma marks the reason optional, but the
 * approved TMJ-121 schema (chk_contract_extension_reason) requires one.
 */
export default function ExtendContractModal({ worker, onClose, onExtended }: ExtendContractModalProps) {
  const [newEnd, setNewEnd] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const extend = useExtendHrContract()

  const close = () => {
    if (extend.isPending) return
    setNewEnd('')
    setReason('')
    setError(null)
    onClose()
  }

  const submit = () => {
    if (!worker) return
    if (!newEnd) return setError('Choose a new end date.')
    if (newEnd <= worker.contract_end) return setError('The new end date must be after the current end date.')
    if (!reason.trim()) return setError('A reason is required to extend a contract.')
    extend.mutate(
      { id: worker.employee_id, newContractEnd: newEnd, reason: reason.trim() },
      {
        onSuccess: () => {
          const end = newEnd
          setNewEnd('')
          setReason('')
          setError(null)
          onExtended(worker.name, end)
        },
        onError: (err) => setError(err.message),
      },
    )
  }

  return (
    <Modal open={worker !== null} onClose={close} labelledBy="tmj-dr-extend-title" className="tmj-dr-dialog tmj-dr-extension-dialog max-w-[460px] rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div]:p-0 [&>div>div]:mt-0">
      {worker && (
        // A real form so Enter in a field submits; noValidate keeps submit()'s own messages.
        <form noValidate onSubmit={(event) => { event.preventDefault(); submit() }} className="tmj-dr-extension-modal flex flex-col gap-[18px] px-7 pb-6 pt-7 font-sans">
          <header className="tmj-dr-modal-header flex h-8 items-center justify-between">
            <h2 id="tmj-dr-extend-title" className="text-[19px] font-medium text-black">Extend Contract</h2>
            <button type="button" onClick={close} aria-label="Close contract extension" className="tmj-dr-modal-close flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
              <img src="/images/deployment-records-4538/close.svg" alt="" className="h-[22px] w-[22px]" />
            </button>
          </header>
          <div className="tmj-dr-extension-modal__worker inline-flex w-fit items-center gap-2 rounded-lg bg-[#f9f9f9] px-3 py-2 text-[13px] font-medium text-black">
            <img src="/images/deployment-records-4538/person.svg" alt="" className="h-4 w-4" />
            <span>{worker.name} — {worker.company_name ?? 'No client'}</span>
          </div>
          <div className="tmj-dr-form-grid grid grid-cols-2 gap-4">
            <div className="tmj-dr-field flex min-w-0 flex-col gap-1.5 text-[13px]">
              <span className="font-medium text-[#525252]">Current End Date</span>
              <span className="tmj-dr-current-date flex h-[42px] items-center rounded-lg border border-[#e2e8f0] bg-[#f9f9f9] px-3 text-sm text-[#525252]">{formatDate(worker.contract_end)}</span>
            </div>
            <label className="tmj-dr-field flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
              New End Date
              <span className="tmj-dr-date-input relative">
                <input
                  type="date"
                  value={newEnd}
                  min={nextDay(worker.contract_end)}
                  onChange={(event) => { setNewEnd(event.target.value); setError(null) }}
                  required
                  className="h-[42px] w-full rounded-lg border border-[#e2e8f0] px-3 pr-9 text-sm font-normal text-[#212124] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20 [&::-webkit-calendar-picker-indicator]:z-10 [&::-webkit-calendar-picker-indicator]:opacity-0"
                />
                <img src="/images/deployment-records-4538/calendar.svg" alt="" className="tmj-dr-date-input__icon pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />
              </span>
            </label>
          </div>
          <label className="tmj-dr-field flex flex-col gap-1.5 text-[13px] font-medium text-black">
            Reason
            <input
              value={reason}
              onChange={(event) => { setReason(event.target.value); setError(null) }}
              maxLength={500}
              required
              placeholder="e.g. Client requested continued deployment"
              className="h-[42px] rounded-lg border border-[#e2e8f0] px-3 text-[13px] font-normal outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20"
            />
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-[#b91c1c]">{error}</p>}
          <div className="tmj-dr-modal-actions flex h-12 gap-3">
            <button type="button" onClick={close} className="tmj-dr-modal-cancel w-[140px] rounded-[10px] text-base font-medium text-[#171717] hover:bg-[#f8f8f8]">Cancel</button>
            <button
              type="submit"
              disabled={extend.isPending}
              className="tmj-dr-modal-primary flex-1 rounded-[10px] bg-[#f54a00] text-[15px] font-medium text-white hover:bg-[#d43f00] disabled:opacity-60"
            >
              {extend.isPending ? 'Extending…' : 'Extend Contract'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
