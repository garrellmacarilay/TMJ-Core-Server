import { useQuery } from '@tanstack/react-query'
import { fetchDispatchForm, recordDispatchFormIssued, type HrDeploymentRecordWithRequirements } from '../api/hr.api'
import { buildDispatchFormHtml, printDispatchForm } from '../utils/dispatch-form-print'
import RecordDocumentDialog from './RecordDocumentDialog'
import StatusPill from './RecordStatusPill'

interface Props {
  record: HrDeploymentRecordWithRequirements
  onClose: () => void
}

/** US-3.7: preview, then log and print the legal-size Dispatch Form. */
export default function DispatchFormPreviewModal({ record, onClose }: Props) {
  const { data: form, isLoading, error, refetch } = useQuery({
    queryKey: ['hr', 'dispatch-form', record.employee_id],
    queryFn: () => fetchDispatchForm(record.employee_id),
    gcTime: 0, // personal data and government IDs: don't keep them cached after the dialog closes
  })

  async function printForm() {
    const logged = await recordDispatchFormIssued(record.employee_id)
    if (!logged.success || !logged.data) throw new Error(logged.error || 'Unable to log the form. Nothing was printed.')
    await printDispatchForm(logged.data)
  }

  return (
    <RecordDocumentDialog title="Generate Dispatch Form" onClose={onClose} onPrint={printForm}
      loading={isLoading} error={error?.message} onRetry={() => void refetch()}
      printLabel="Print Form" printedMessage="Sent to the print dialog. Set paper size to Legal (8.5 x 14 in)."
      previewLabel="Dispatch form preview" message="Prints on legal-size paper (8.5 x 14 in). Blank fields print as lines to fill in by hand."
      preview={form && <div style={{ width: 408, height: 672, overflow: 'hidden', background: 'white' }}>
        {/* 8.5 x 14 in at 96 dpi, shown at half size. */}
        <iframe title="Dispatch form preview" srcDoc={buildDispatchFormHtml(form)} sandbox=""
          style={{ width: 816, height: 1344, border: 0, boxSizing: 'border-box', padding: '48px 53px', transform: 'scale(.5)', transformOrigin: '0 0' }} />
      </div>}
    >
      {form && <dl>
        <div><dt>Worker name</dt><dd className="record-document-value">{form.full_name}</dd></div>
        <div><dt>Worker ID</dt><dd className="record-document-value">{form.employee_no}</dd></div>
        <div><dt>Status</dt><dd><StatusPill staff type="compliance" value={record.compliance} /></dd></div>
      </dl>}
    </RecordDocumentDialog>
  )
}
