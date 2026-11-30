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
    <Modal open={worker !== null} onClose={close} title="Extend Contract" description={worker ? `${worker.name} — ${worker.company_name ?? 'No client'}` : undefined} className="max-w-[460px]">
      {worker && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5 text-[13px]">
            <span className="font-medium">Current End Date</span>
            <span className="rounded-lg bg-[#f9f9f9] px-3 py-2.5">{formatDate(worker.contract_end)}</span>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">
            New End Date
            <input
              type="date"
              value={newEnd}
              min={nextDay(worker.contract_end)}
              onChange={(event) => { setNewEnd(event.target.value); setError(null) }}
              required
              className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[13px] font-normal outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">
            Reason
            <textarea
              value={reason}
              onChange={(event) => { setReason(event.target.value); setError(null) }}
              rows={3}
              maxLength={500}
              required
              placeholder="e.g. Client requested continued deployment"
              className="resize-none rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13px] font-normal outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20"
            />
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-[#b91c1c]">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={close} className="h-11 flex-1 rounded-[10px] border border-[#e2e8f0] text-sm font-medium hover:bg-[#f8f8f8]">Cancel</button>
            <button
              type="button"
              onClick={submit}
              disabled={extend.isPending}
              className="h-11 flex-1 rounded-[10px] bg-[#f54a00] text-sm font-medium text-white hover:bg-[#d43f00] disabled:opacity-60"
            >
              {extend.isPending ? 'Extending…' : 'Extend Contract'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
