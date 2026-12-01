import { useState } from 'react'
import Modal from '@/shared/components/Modal'
import { useArchiveHrRecord } from '@/modules/employees/hooks/useHrRecords'

interface ArchiveWorkerModalProps {
  worker: { employee_id: string; employee_no: string; name: string } | null
  onClose: () => void
  onArchived: (name: string) => void
}

/**
 * Archive confirmation (Figma 10:4418 layout). Figma words this as a permanent
 * delete; US-3.11 forbids hard deletes, so the copy describes a soft archive.
 */
export default function ArchiveWorkerModal({ worker, onClose, onArchived }: ArchiveWorkerModalProps) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const archive = useArchiveHrRecord()

  const close = () => {
    if (archive.isPending) return
    setReason('')
    setError(null)
    onClose()
  }

  const submit = () => {
    if (!worker) return
    const trimmed = reason.trim()
    if (!trimmed) return setError('A reason is required to archive a worker.')
    archive.mutate(
      { id: worker.employee_id, reason: trimmed },
      {
        onSuccess: () => {
          setReason('')
          setError(null)
          onArchived(worker.name)
        },
        onError: (err) => setError(err.message),
      },
    )
  }

  return (
    <Modal open={worker !== null} onClose={close} labelledBy="tmj-dr-archive-title" className="tmj-dr-dialog tmj-dr-archive-dialog max-w-[420px] rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div]:p-0 [&>div>div]:mt-0">
      {worker && (
        <div className="tmj-dr-archive-modal flex flex-col items-center gap-[15px] px-8 pb-7 pt-8 font-sans">
          <div className="tmj-dr-archive-modal__icon flex h-14 w-14 items-center justify-center rounded-full">
            <img src="/images/deployment-records-4538/warning.svg" alt="" className="h-[26px] w-[26px]" />
          </div>
          <h2 id="tmj-dr-archive-title" className="tmj-dr-archive-modal__title text-center text-xl font-medium text-black">Archive this record?</h2>
          <p className="tmj-dr-archive-modal__copy text-center text-sm leading-[1.5] text-[#525252]">
            {worker.name}&apos;s deployment record will move to Archived Workers and their current deployment will end.
            Documents, compliance history, and past contracts will be kept, and the worker can be restored later.
          </p>
          <label className="tmj-dr-field flex w-full flex-col gap-1.5 text-[13px] font-medium text-black">
            Reason for archiving
            <textarea
              value={reason}
              onChange={(event) => { setReason(event.target.value); setError(null) }}
              rows={3}
              maxLength={500}
              required
              placeholder="e.g. Contract completed"
              className="resize-none rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13px] font-normal outline-none focus:border-[#e7000b] focus:ring-2 focus:ring-[#e7000b]/20"
            />
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-[#b91c1c]">{error}</p>}
          <div className="tmj-dr-modal-actions flex h-12 w-full gap-3">
            <button type="button" onClick={close} className="tmj-dr-modal-cancel w-[140px] rounded-[10px] text-base font-medium text-[#171717] hover:bg-[#f8f8f8]">Cancel</button>
            <button
              type="button"
              onClick={submit}
              disabled={archive.isPending}
              className="tmj-dr-modal-primary is-destructive flex-1 rounded-[10px] bg-[#e7000b] text-base font-medium text-white hover:bg-[#c60009] disabled:opacity-60"
            >
              {archive.isPending ? 'Archiving…' : 'Archive Record'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
