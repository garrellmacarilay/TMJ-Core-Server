import { useId, useState, type ReactNode } from 'react'
import Modal from '@/shared/components/Modal'
import './RecordDocumentDialog.css'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  previewLabel: string
  preview: ReactNode
  message?: string
  loading?: boolean
  error?: string
  onRetry?: () => void
  generate?: () => Promise<{ success: boolean; blob?: Blob; filename?: string; error?: string }>
  /** Direct print (e.g. thermal slip). Throw to surface an error in the dialog. */
  onPrint?: () => Promise<void>
  /** Label and success note for the direct-print button. */
  printLabel?: string
  printedMessage?: string
}

export default function RecordDocumentDialog({
  title, onClose, children, previewLabel, preview, message, loading, error, onRetry, generate, onPrint,
  printLabel = 'Print Slip', printedMessage = 'Sent to the print dialog. Choose your 58mm printer.',
}: Props) {
  const titleId = useId()
  const previewId = useId()
  const [expanded, setExpanded] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [generationError, setGenerationError] = useState('')
  const [result, setResult] = useState('')

  async function printDirect() {
    if (!onPrint || generating) return
    setGenerating(true)
    setGenerationError('')
    setResult('')
    try {
      await onPrint()
      setResult(printedMessage)
    } catch (cause) {
      setGenerationError(cause instanceof Error ? cause.message : 'Unable to print.')
    } finally {
      setGenerating(false)
    }
  }

  async function saveAndPrint() {
    if (!generate || generating) return
    setGenerating(true)
    setGenerationError('')
    setResult('')
    // Open during the click so browsers allow the PDF viewer after the audited request.
    const viewer = window.open('about:blank', '_blank')
    if (viewer) viewer.opener = null
    try {
      const pdf = await generate()
      if (!pdf.success || !pdf.blob) throw new Error(pdf.error || 'Unable to generate the PDF.')
      const url = URL.createObjectURL(pdf.blob)
      if (viewer && !viewer.closed) {
        viewer.location.replace(url)
        setResult('PDF opened. Use the viewer to save or print.')
      } else {
        const link = document.createElement('a')
        link.href = url
        link.download = pdf.filename || 'document.pdf'
        link.click()
        setResult('PDF downloaded. Open the file to print.')
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (cause) {
      viewer?.close()
      setGenerationError(cause instanceof Error ? cause.message : 'Unable to generate the PDF.')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <Modal open onClose={onClose} labelledBy={titleId} className="record-document-dialog"
      overlayClassName="record-document-overlay">
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" aria-label="Close dialog" onClick={onClose}>
          <img src="/images/deployment-records-4538/close.svg" width="22" height="22" alt="" />
        </button>
      </header>
      {loading ? <p role="status">Loading preview…</p> : error ? (
        <div role="alert"><p>{error}</p>{onRetry && <button type="button" className="record-document-retry" onClick={onRetry}>Try again</button>}</div>
      ) : <>
        {children}
        <div id={previewId} className="record-document-preview" data-expanded={expanded}>
          {expanded ? preview : previewLabel}
        </div>
        {message && <p className="record-document-note">{message}</p>}
        {generationError && <p role="alert">{generationError}</p>}
        {result && <p role="status">{result}</p>}
        <footer>
          <button type="button" aria-controls={previewId} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Hide preview' : 'Preview'}
          </button>
          <button type="button" disabled={(!generate && !onPrint) || generating} onClick={onPrint ? printDirect : saveAndPrint}>
            {generating ? 'Generating…' : generate ? 'Save & Print' : printLabel}
          </button>
        </footer>
      </>}
    </Modal>
  )
}
