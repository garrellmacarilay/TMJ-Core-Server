import Modal from './Modal'

interface SuccessModalProps {
  open: boolean
  onClose: () => void
  applicationNo: string
  submittedAt?: string
}

export default function SuccessModal({ open, onClose, applicationNo, submittedAt }: SuccessModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Application Submitted Successfully!"
      description="Your application has been received and is now pending review."
    >
      <div className="flex flex-col items-center py-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/30">
          <svg
            className="h-9 w-9 text-emerald-600 dark:text-emerald-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
          Your application number is:
        </p>
        <p className="mt-1 text-2xl font-bold tracking-wide text-primary">
          {applicationNo}
        </p>
        {submittedAt && (
          <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
            Submitted at {new Date(submittedAt).toLocaleString()}
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-button bg-primary px-4 py-3 text-base font-semibold text-white shadow-sm hover:bg-primary-600 transition-colors"
        >
          Done
        </button>
      </div>
    </Modal>
  )
}