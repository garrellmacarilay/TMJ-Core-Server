import Modal from './Modal'
import './SuccessModal.css'

interface SuccessModalProps {
  open: boolean
  onClose: () => void
}

export default function SuccessModal({ open, onClose }: SuccessModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Application Submitted!"
      className="applicant-success-modal"
      overlayClassName="applicant-success-modal-overlay"
    >
      <div className="applicant-success-modal__content">
        <img
          src="/images/applicant-form-1986/submitted.svg"
          width="80"
          height="80"
          alt=""
          className="applicant-success-modal__icon"
        />
        <div className="applicant-success-modal__text">
          <h2 aria-hidden="true">Application Submitted!</h2>
          <p>
            Thank you for applying. Our HR team will review your documents and get back to you by email once your requirements have been validated.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="applicant-success-modal__done"
        >
          Done
        </button>
      </div>
    </Modal>
  )
}
