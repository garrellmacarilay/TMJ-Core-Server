import type { DragEvent } from 'react'
import Modal from '@/shared/components/Modal'
import type { DocumentEntry } from '../types'
import './ApplicantDocumentUploadModal.css'

interface ApplicantDocumentUploadModalProps {
  open: boolean
  requirementName: string
  uploadedDocument: DocumentEntry | null
  selectedFile: File | null
  isUploading: boolean
  error: string
  onClose: () => void
  onFileSelect: (file: File) => void
  onFileRemove: () => void
  onUpload: () => void
}

function formatFileSize(bytes: number | null | undefined) {
  if (!bytes) return ''
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export default function ApplicantDocumentUploadModal({
  open,
  requirementName,
  uploadedDocument,
  selectedFile,
  isUploading,
  error,
  onClose,
  onFileSelect,
  onFileRemove,
  onUpload,
}: ApplicantDocumentUploadModalProps) {
  const fileName = selectedFile?.name ?? uploadedDocument?.original_filename ?? ''
  const fileSize = selectedFile?.size ?? uploadedDocument?.file_size
  const hasFile = Boolean(fileName)
  const hasUploadedDocument = Boolean(uploadedDocument)

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (hasFile || isUploading) return
    const file = event.dataTransfer.files?.[0]
    if (file) onFileSelect(file)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload Required Document"
      className="applicant-upload-modal"
      overlayClassName="applicant-upload-modal-overlay"
    >
      <div className="applicant-upload-modal__header">
        <h2>Upload Required Document</h2>
        <button type="button" onClick={onClose} aria-label="Close upload dialog">
          <img src="/images/applicant-form-1844/close.svg" width="24" height="24" alt="" />
        </button>
      </div>

      <p className="applicant-upload-modal__requirement">Required: {requirementName}</p>

      <div
        className={`applicant-upload-dropzone${hasFile ? ' is-disabled' : ''}`}
        onDrop={handleDrop}
        onDragOver={(event) => event.preventDefault()}
        aria-disabled={hasFile || isUploading}
      >
        <img
          src={`/images/applicant-form-1844/${hasFile ? 'upload-dropzone-disabled.svg' : 'upload-dropzone.svg'}`}
          width="32"
          height="32"
          alt=""
        />
        <p>{hasUploadedDocument ? 'One document already uploaded' : selectedFile ? 'One document selected' : 'Drag and drop files here'}</p>
        {hasFile ? (
          <span className="applicant-upload-browse is-disabled">Browse Files</span>
        ) : (
          <label className="applicant-upload-browse" htmlFor="applicant-upload-file">
            Browse Files
            <input
              id="applicant-upload-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) onFileSelect(file)
              }}
              disabled={isUploading}
            />
          </label>
        )}
      </div>

      <p className="applicant-upload-modal__help">
        {hasUploadedDocument
          ? 'Only one document can be uploaded for this requirement.'
          : hasFile
          ? 'Only one document can be uploaded. Remove the selected file to choose another.'
          : 'PDF, JPG, or PNG — up to 10MB per file'}
      </p>

      {hasFile && (
        <div className="applicant-upload-file-row">
          <span className="applicant-upload-file-row__info">
            <img src="/images/applicant-form-1844/file.svg" width="20" height="20" alt="" />
            <span>
              <strong>{fileName}</strong>
              <small>{formatFileSize(fileSize)}</small>
            </span>
          </span>
          {selectedFile && (
            <button type="button" onClick={onFileRemove} disabled={isUploading} aria-label={`Remove ${fileName}`}>
              <img src="/images/applicant-form-1844/remove.svg" width="18" height="18" alt="" />
            </button>
          )}
        </div>
      )}

      {error && <p className="applicant-upload-modal__error" role="alert">{error}</p>}

      <div className="applicant-upload-modal__footer">
        <button type="button" className="applicant-upload-modal__cancel" onClick={onClose} disabled={isUploading}>Cancel</button>
        <button
          type="button"
          className="applicant-upload-modal__submit"
          onClick={onUpload}
          disabled={!selectedFile || hasUploadedDocument || isUploading}
        >
          {isUploading ? 'Uploading…' : 'Upload'}
        </button>
      </div>
    </Modal>
  )
}
