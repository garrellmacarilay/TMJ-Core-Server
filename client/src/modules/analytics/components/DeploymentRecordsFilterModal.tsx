import { useEffect, useState } from 'react'
import type { HrReferenceData } from '@/modules/employees/api/hr.api'
import Modal from '@/shared/components/Modal'

const closeIcon = '/images/deployment-records-4538/close.svg'
const checkIcon = '/images/deployment-records-4538/check.svg'

interface DeploymentRecordsFilterModalProps {
  open: boolean
  status: string
  compliance: string
  companyId: string
  companies: HrReferenceData['companies']
  onClose: () => void
  onApply: (filters: { status: string; compliance: string; companyId: string }) => void
}

const filterChipClass = (selected: boolean) =>
  `inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00] ${selected ? 'border-[#f54a00] bg-[#fee9e0] text-[#f54a00]' : 'border-[#e2e8f0] bg-white text-black hover:bg-[#f8f8f8]'}`

export default function DeploymentRecordsFilterModal({ open, status, compliance, companyId, companies, onClose, onApply }: DeploymentRecordsFilterModalProps) {
  const [draftStatus, setDraftStatus] = useState(status)
  const [draftCompliance, setDraftCompliance] = useState(compliance)
  const [draftCompanyId, setDraftCompanyId] = useState(companyId)

  useEffect(() => {
    if (!open) return
    setDraftStatus(status)
    setDraftCompliance(compliance)
    setDraftCompanyId(companyId)
  }, [open, status, compliance, companyId])

  const reset = () => {
    setDraftStatus('')
    setDraftCompliance('')
    setDraftCompanyId('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="max-w-[420px] rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div]:p-0 [&>div>div]:mt-0"
    >
      <div className="flex flex-col gap-5 overflow-hidden p-7 font-sans">
        <header className="flex h-8 items-center justify-between">
          <h2 className="text-xl font-medium text-black">Filter Records</h2>
          <button type="button" onClick={onClose} aria-label="Close filters" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
            <img src={closeIcon} alt="" className="h-[22px] w-[22px]" />
          </button>
        </header>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] font-medium text-black">Deployment Status</legend>
          <div className="flex gap-2">
            {[['', 'All'], ['Trainee', 'Trainee'], ['Regular', 'Regular']].map(([value, label]) => (
              <button key={label} type="button" aria-pressed={draftStatus === value} onClick={() => setDraftStatus(value)} className={filterChipClass(draftStatus === value)}>
                {draftStatus === value && <img src={checkIcon} alt="" className="h-3.5 w-3.5" />}
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] font-medium text-black">Compliance Status</legend>
          <div className="flex gap-2">
            {[['', 'All'], ['Compliant', 'Validated'], ['Pending', 'Pending'], ['Failed', 'Failed']].map(([value, label]) => (
              <button key={label} type="button" aria-pressed={draftCompliance === value} onClick={() => setDraftCompliance(value)} className={filterChipClass(draftCompliance === value)}>
                {draftCompliance === value && <img src={checkIcon} alt="" className="h-3.5 w-3.5" />}
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-[13px] font-medium text-black">Department / Client</legend>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button type="button" aria-pressed={!draftCompanyId} onClick={() => setDraftCompanyId('')} className={filterChipClass(!draftCompanyId)}>
              {!draftCompanyId && <img src={checkIcon} alt="" className="h-3.5 w-3.5" />}
              All
            </button>
            {companies.map((company) => (
              <button key={company.id} type="button" aria-pressed={draftCompanyId === company.id} onClick={() => setDraftCompanyId(company.id)} className={filterChipClass(draftCompanyId === company.id)}>
                {company.company_name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex h-12 gap-3">
          <button type="button" onClick={reset} className="w-[120px] rounded-[10px] text-[15px] font-medium text-[#171717] hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">Reset</button>
          <button type="button" onClick={() => onApply({ status: draftStatus, compliance: draftCompliance, companyId: draftCompanyId })} className="flex-1 rounded-[10px] bg-[#f54a00] text-[15px] font-medium text-white hover:bg-[#d94300] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]">Apply Filters</button>
        </div>
      </div>
    </Modal>
  )
}
