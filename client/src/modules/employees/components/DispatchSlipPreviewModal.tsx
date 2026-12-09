import { recordDispatchSlipIssued, type HrDeploymentRecordWithRequirements } from '../api/hr.api'
import { printThermalSlip } from '../utils/thermal-print'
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

  // US-3.8: log issuance first, then print the 58mm slip.
  async function printSlip() {
    const logged = await recordDispatchSlipIssued(record.employee_id)
    if (!logged.success) throw new Error(logged.error || 'Unable to log the slip. Nothing was printed.')
    await printThermalSlip({
      title: 'TMJ DISPATCH SLIP',
      rows: [
        ['Name', name],
        ['Worker ID', record.employee_no],
        ['Status', record.compliance],
        ['Deployment', deployment],
        ['Factory', record.company_name || 'Unassigned'],
        ['Dispatcher', staffName],
      ],
      footer: ['TMJ Manpower Services', `Issued ${new Date().toLocaleString('en-PH')}`],
    })
  }

  return (
    <RecordDocumentDialog title="Generate Dispatch Slip" onClose={onClose} onPrint={printSlip}
      previewLabel="Dispatch slip preview" message="Prints a 58mm slip. In the print dialog, choose your thermal printer and set paper size to 58mm."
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
