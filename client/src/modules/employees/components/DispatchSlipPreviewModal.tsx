import { recordDispatchSlipIssued, type HrDeploymentRecordWithRequirements } from '../api/hr.api'
import { printThermalSlip } from '../utils/thermal-print'
import RecordDocumentDialog from './RecordDocumentDialog'
import StatusPill from './RecordStatusPill'

// Header from TMJ's paper Dispatch Slip; address matches the website (Gar, 2026-12-11).
const SLIP_HEADER = ['T.M.J. MANPOWER SERVICES', '60 Bagbaguin Rd, Meycauayan, 3020 Bulacan', 'Tel. (02) 407-8486']

interface Props {
  record: HrDeploymentRecordWithRequirements
  staffName: string
  onClose: () => void
}

export default function DispatchSlipPreviewModal({ record, staffName, onClose }: Props) {
  const name = [record.profile?.first_name, record.profile?.last_name].filter(Boolean).join(' ') || 'Not recorded'
  const deployment = record.status === 'Ended' ? 'Ended' : record.employment_status

  // US-3.8: log issuance first, then print the 58mm slip in the paper Dispatch Slip layout.
  async function printSlip() {
    const logged = await recordDispatchSlipIssued(record.employee_id)
    if (!logged.success) throw new Error(logged.error || 'Unable to log the slip. Nothing was printed.')
    const slip = logged.data
    await printThermalSlip({
      header: SLIP_HEADER,
      title: 'DISPATCH SLIP',
      rows: [
        ['Company Name', slip?.company_name || record.company_name || ''],
        ['Address', slip?.company_address || ''],
        ['Manager', slip?.company_manager || ''],
        ['Employee Name', slip?.worker_name || (name === 'Not recorded' ? '' : name)],
        ['Position', slip?.position || record.position || ''],
        ['Date', new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })],
      ],
      signature: { name: staffName, label: "Dispatcher's Signature" },
    })
  }

  return (
    <RecordDocumentDialog title="Generate Dispatch Slip" onClose={onClose} onPrint={printSlip}
      previewLabel="Dispatch slip preview" message="Prints a 58mm slip. In the print dialog, choose your thermal printer and set paper size to 58mm."
      preview={<div className="w-full bg-white p-4 text-center text-sm">
        <strong>{SLIP_HEADER[0]}</strong>
        <p className="text-xs">{SLIP_HEADER[1]} · {SLIP_HEADER[2]}</p>
        <p className="my-2 text-lg font-black">DISPATCH SLIP</p>
        <p>{record.company_name || 'Company not recorded'}</p>
        <p><strong>{name}</strong> · {record.position || 'Position not recorded'}</p>
        <p className="mt-3">Dispatcher: {staffName}</p>
      </div>}
    >
      <dl>
        <div><dt>Worker name</dt><dd className="record-document-value">{name}</dd></div>
        <div><dt>Worker ID</dt><dd className="record-document-value">{record.employee_no}</dd></div>
        <div><dt>Status</dt><dd><StatusPill staff type="compliance" value={record.compliance} /></dd></div>
        <div><dt>Deployment</dt><dd><StatusPill staff type="deployment" value={deployment} /></dd></div>
        <div><dt>Factory address and manager</dt><dd className="record-document-value">From the factory record</dd></div>
        <div><dt>Validated by</dt><dd className="record-document-value">Not available</dd></div>
      </dl>
    </RecordDocumentDialog>
  )
}
