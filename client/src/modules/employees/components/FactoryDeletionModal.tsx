import { useId, useRef, useState } from 'react'
import Modal from '@/shared/components/Modal'
import { cn } from '@/lib/utils'
import { useManageFactoryDeletion } from '@/modules/employees/hooks/useHrRecords'
import type { ClientMasterRow, FactoryDeletionAction } from '@/modules/employees/api/hr.api'

const DELETED = 'It will be hidden from lists, dropdowns and Excel import. Past worker records keep its name.'

/** `button` is the row button, `submit` the dialog's; `needs*` mirror what the server requires. */
const ACTIONS: Record<FactoryDeletionAction, {
  button: string
  buttonName: (name: string) => string
  title: string
  effect: (name: string) => string
  submit: string
  done: (name: string) => string
  needsReason?: boolean
  needsNoActiveWorkers?: boolean
}> = {
  request: {
    button: 'Delete',
    buttonName: (name) => `Delete ${name}`,
    title: 'Delete this factory?',
    effect: (name) => `This sends a request to delete ${name} to the HR Manager. Nothing changes until they approve. After that, it is hidden from lists, dropdowns and Excel import. Past worker records keep its name.`,
    submit: 'Request deletion',
    done: (name) => `Deletion of ${name} was requested. The HR Manager will review it.`,
    needsReason: true,
    needsNoActiveWorkers: true,
  },
  cancel: {
    button: 'Cancel request',
    buttonName: (name) => `Cancel request to delete ${name}`,
    title: 'Cancel deletion request',
    effect: (name) => `The request to delete ${name} will be withdrawn. The factory stays in the lists.`,
    submit: 'Cancel request',
    done: (name) => `The request to delete ${name} was cancelled.`,
  },
  approve: {
    button: 'Approve',
    buttonName: (name) => `Approve deletion of ${name}`,
    title: 'Approve factory deletion',
    effect: (name) => `${name} will be deleted now. ${DELETED}`,
    submit: 'Approve and delete',
    done: (name) => `${name} was deleted.`,
    needsNoActiveWorkers: true,
  },
  reject: {
    button: 'Reject',
    buttonName: (name) => `Reject deletion of ${name}`,
    title: 'Reject factory deletion',
    effect: (name) => `The request will be closed and ${name} stays in the lists.`,
    submit: 'Reject request',
    done: (name) => `The request to delete ${name} was rejected.`,
  },
  delete: {
    button: 'Delete',
    buttonName: (name) => `Delete ${name}`,
    title: 'Delete factory',
    effect: (name) => `${name} will be deleted now. ${DELETED}`,
    submit: 'Delete factory',
    done: (name) => `${name} was deleted.`,
    needsReason: true,
    needsNoActiveWorkers: true,
  },
}

interface FactoryDeletionButtonProps {
  factory: ClientMasterRow
  action: FactoryDeletionAction
  onSelect: (target: { factory: ClientMasterRow; action: FactoryDeletionAction }) => void
  className?: string
}

/** Opens the dialog for one action; blocked, with the reason shown, while workers are active at the factory. */
export function FactoryDeletionButton({ factory, action, onSelect, className }: FactoryDeletionButtonProps) {
  const noteId = useId()
  const { button, buttonName, needsNoActiveWorkers } = ACTIONS[action]
  const blocked = Boolean(needsNoActiveWorkers) && factory.active_workers > 0
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        disabled={blocked}
        onClick={() => onSelect({ factory, action })}
        aria-label={buttonName(factory.company_name)}
        aria-describedby={blocked ? noteId : undefined}
        className={cn('whitespace-nowrap text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-50', className)}
      >
        {button}
      </button>
      {blocked && <span id={noteId} className="text-xs text-[#525252]">Has active workers</span>}
    </span>
  )
}

interface FactoryDeletionModalProps {
  factory: ClientMasterRow
  action: FactoryDeletionAction
  onClose: () => void
  onDone: (message: string) => void
}

/** Confirms any of the five deletion steps. Mount it only while open, so each opening starts clean. */
export default function FactoryDeletionModal({ factory, action, onClose, onDone }: FactoryDeletionModalProps) {
  const { title, effect, submit: submitLabel, done, needsReason } = ACTIONS[action]
  const name = factory.company_name
  const manage = useManageFactoryDeletion()
  const [reasonMissing, setReasonMissing] = useState(false)
  const error = reasonMissing ? 'A reason is required.' : manage.error?.message
  const errorId = useId()

  // Modal moves focus whenever onClose changes identity, so give it one that never does.
  const latestClose = useRef(onClose)
  latestClose.current = () => { if (!manage.isPending) onClose() }
  const [close] = useState(() => () => latestClose.current())

  // isPending only updates on the next render, too late to stop a fast double-click.
  const sending = useRef(false)

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (sending.current || manage.isPending) return
    const field = event.currentTarget.elements.namedItem('reason') as HTMLTextAreaElement | null
    const reason = needsReason ? field?.value.trim() : undefined
    if (needsReason && !reason) {
      setReasonMissing(true)
      field?.focus()
      return
    }
    sending.current = true
    manage.mutate(
      { id: factory.id, action, reason },
      { onSuccess: () => onDone(done(name)), onError: () => { sending.current = false } },
    )
  }

  return (
    <Modal open onClose={close} title={title} description={effect(name)} className="max-w-[480px] break-words">
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        {(action === 'approve' || action === 'reject') && (
          <div className="rounded-lg bg-[#f9f9f9] px-3 py-2 text-[13px]">
            <p className="font-medium">Reason from {factory.deletion_requested_by_name || 'HR Staff'}</p>
            <p className="mt-1 whitespace-pre-wrap text-[#525252]">{factory.deletion_reason || 'Not recorded'}</p>
          </div>
        )}
        {needsReason && (
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">
            Reason *
            <textarea
              name="reason"
              rows={3}
              maxLength={500}
              required
              readOnly={manage.isPending}
              aria-invalid={reasonMissing}
              aria-describedby={error ? errorId : undefined}
              onChange={() => setReasonMissing(false)}
              className="resize-none rounded-lg border border-[#e2e8f0] px-3 py-2 text-[13px] font-normal outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20"
            />
          </label>
        )}
        {error && <p id={errorId} role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-[#b91c1c]">{error}</p>}
        <div className="mt-1 flex gap-3">
          <button type="button" onClick={close} disabled={manage.isPending} className="h-11 flex-1 rounded-[10px] border border-[#e2e8f0] text-sm font-medium hover:bg-[#f8f8f8] disabled:opacity-60">Close</button>
          <button
            type="submit"
            disabled={manage.isPending}
            className={cn('h-11 flex-1 rounded-[10px] text-sm font-medium text-white disabled:opacity-60', action === 'request' || action === 'approve' || action === 'delete' ? 'bg-[#e7000b] hover:bg-[#c60009]' : 'bg-[#f54a00] hover:bg-[#d43f00]')}
          >
            {manage.isPending ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
