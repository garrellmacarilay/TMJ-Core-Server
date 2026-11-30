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
    <Modal open={worker !== null} onClose={close} title="Archive this record?" description={worker?.name} className="max-w-[420px]">
      {worker && (
        <div className="flex flex-col gap-4">
          <p className="text-[13px] text-[#525252]">
            {worker.name} ({worker.employee_no}) moves to Archived Workers and their current deployment ends.
            Documents, compliance history, and past contracts are kept, and the worker can be restored later.
          </p>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">
            Reason for archiving
            <textarea
              value={reason}
              onChange={(event) => { setReason(event.target.value); setError(null) }}
              rows={3}
              maxLength={500}
              required
              placeholder="e.g. Contract completed"
              className="resize-none rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13px] font-normal outline-none focus:border-[#db2626] focus:ring-2 focus:ring-[#db2626]/20"
            />
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-[#b91c1c]">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={close} className="h-11 flex-1 rounded-[10px] border border-[#e2e8f0] text-sm font-medium hover:bg-[#f8f8f8]">Cancel</button>
            <button
              type="button"
              onClick={submit}
              disabled={archive.isPending}
              className="h-11 flex-1 rounded-[10px] bg-[#db2626] text-sm font-medium text-white hover:bg-[#b91c1c] disabled:opacity-60"
            >
              {archive.isPending ? 'Archiving…' : 'Archive Record'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
