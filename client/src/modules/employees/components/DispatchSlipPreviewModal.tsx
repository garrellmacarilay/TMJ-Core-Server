import type { HrDeploymentRecordWithRequirements } from '../api/hr.api'
import RecordDocumentDialog from './RecordDocumentDialog'
import StatusPill from './RecordStatusPill'

interface Props {
  record: HrDeploymentRecordWithRequirements
  staffName: string
  onClose: () => void
}

export default function DispatchSlipPreviewModal({ record, staffName, onClose }: Props) {
  const name = [record.profile?.first_name, record.profile?.last_name].filter(Boolean).join(' ') || 'Not recorded'
  const deployment = record.status === 'Ended' ? 'Ended' : record.employment_status

  return (
    <RecordDocumentDialog title="Generate Dispatch Slip" onClose={onClose}
      previewLabel="Dispatch slip preview" message="Preview only. Slip printing is unavailable."
      preview={<div className="w-full bg-white p-4 text-center">
        <strong>{name}</strong><p>{record.employee_no}</p>
        <p>{record.company_name || 'Unassigned'} · {record.position || 'Position not recorded'}</p>
        <p className="mt-3">Previewed by {staffName}</p>
      </div>}
    >
      <dl>
        <div><dt>Worker name</dt><dd className="record-document-value">{name}</dd></div>
        <div><dt>Worker ID</dt><dd className="record-document-value">{record.employee_no}</dd></div>
        <div><dt>Status</dt><dd><StatusPill staff type="compliance" value={record.compliance} /></dd></div>
        <div><dt>Deployment</dt><dd><StatusPill staff type="deployment" value={deployment} /></dd></div>
        <div><dt>Factory HR manager name</dt><dd className="record-document-value">Not available</dd></div>
        <div><dt>Validated by</dt><dd className="record-document-value">Not available</dd></div>
      </dl>
    </RecordDocumentDialog>
  )
}
