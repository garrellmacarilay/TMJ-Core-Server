import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchDispatchForm, saveStaffRecord, type HrReferenceData } from '@/modules/employees/api/hr.api'
import { HR_COMPLIANCE_QUERY_KEY, HR_COMPLIANCE_ALERTS_QUERY_KEY, HR_EMPLOYEE_MASTER_QUERY_KEY, HR_CLIENT_MASTER_QUERY_KEY, invalidateWorkerViews } from '@/modules/employees/hooks/useHrRecords'
import { APPLICATION_QUEUE_QUERY_KEY, APPLICATION_REVIEW_QUERY_KEY } from '@/modules/applicants/hooks/useApplicationReview'
import { staffRecordChanges } from './staffRecordChanges'
import './StaffEditRecord.css'

interface Props {
  employeeId: string
  referenceData?: HrReferenceData
  onClose: () => void
  onSaved: () => void
}

export default function StaffEditRecord({ employeeId, referenceData, onClose, onSaved }: Props) {
  const cache = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['staff-edit-record', employeeId],
    queryFn: () => fetchDispatchForm(employeeId, true),
    // Keep a stable baseline while typing and discard sensitive data on exit.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })
  const deployment = data?.deployment

  return (
    <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:pb-8 lg:pt-10">
      <div className="mx-auto max-w-[1120px]">
        <header className="mb-6 flex items-center gap-3">
          <button type="button" autoFocus disabled={saving} onClick={onClose} aria-label="Back to Records"
            className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#e2e8f0] bg-white hover:bg-[#fafafa]">
            <img src="/images/owner-account/back.svg" width="18" height="18" alt="" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[26px] font-medium leading-[1.5]">Edit Record</h1>
            {data && <p className="mt-1 break-words text-sm text-[#525252]">Personal data sheet — {data.full_name} ({data.employee_no})</p>}
          </div>
        </header>
        {isLoading && <p role="status">Loading worker record…</p>}
        {isError && <p role="alert">The record could not be loaded. <button type="button" className="underline" onClick={() => refetch()}>Retry</button></p>}
        {data && <form className="staff-edit-record" autoComplete="off" onSubmit={async event => {
          event.preventDefault()
          if (saving) return
          setMessage('')
          try {
            const changes = staffRecordChanges(data, new FormData(event.currentTarget))
            if (!Object.keys(changes).length) {
              setMessage('No changes to save.')
              return
            }
            setSaving(true)
            await saveStaffRecord(employeeId, changes)
            invalidateWorkerViews(cache)
            for (const queryKey of [APPLICATION_QUEUE_QUERY_KEY, APPLICATION_REVIEW_QUERY_KEY, HR_COMPLIANCE_QUERY_KEY,
              HR_COMPLIANCE_ALERTS_QUERY_KEY, HR_EMPLOYEE_MASTER_QUERY_KEY, HR_CLIENT_MASTER_QUERY_KEY, ['contract-renewals'], ['hr', 'dispatch-form', employeeId]]) {
              void cache.invalidateQueries({ queryKey })
            }
            onSaved()
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Unable to save the record.')
          } finally {
            setSaving(false)
          }
        }}>
          <fieldset disabled={saving} className="grid min-w-0 gap-6">
            <section>
              <h2>Personal Information</h2>
              <div className="grid gap-[18px] md:grid-cols-3">
                <label>First Name
                  <input name="profile.first_name" defaultValue={data.profile?.first_name ?? ''} type="text" required maxLength={100} />
                </label>
                <label>Middle Name
                  <input name="profile.middle_name" defaultValue={data.profile?.middle_name ?? ''} type="text" maxLength={100} />
                </label>
                <label>Last Name
                  <input name="profile.last_name" defaultValue={data.profile?.last_name ?? ''} type="text" required maxLength={100} />
                </label>
                <label className="col-span-full">Address
                  <textarea name="personal_information.address" defaultValue={data.personal_information?.address ?? ''} maxLength={2000} />
                </label>
                <label>Date of Birth
                  <input name="personal_information.birth_date" defaultValue={data.personal_information?.birth_date ?? ''} type="date" />
                </label>
                <label>Place of Birth
                  <input name="personal_information.birth_place" defaultValue={data.personal_information?.birth_place ?? ''} type="text" />
                </label>
                <label>Civil Status
                  <input name="personal_information.civil_status" defaultValue={data.personal_information?.civil_status ?? ''} type="text" />
                </label>
                <label>Citizenship
                  <input name="personal_information.citizenship" defaultValue={data.personal_information?.citizenship ?? ''} type="text" />
                </label>
                <label>Religion
                  <input name="personal_information.religion" defaultValue={data.personal_information?.religion ?? ''} type="text" />
                </label>
                <label>Sex
                  <select name="personal_information.gender" defaultValue={data.personal_information?.gender ?? ''}>
                    <option value="">Select</option>
                    {Array.from(new Set(['Female', 'Male', 'Prefer not to say', data.personal_information?.gender])).map(value =>
                      value && <option key={value}>{value}</option>)}
                  </select>
                </label>
                <label>Height (cm)
                  <input name="personal_information.height" defaultValue={data.personal_information?.height ?? ''} type="number" min="0.01" max="9999.99" step="0.01" />
                </label>
                <label>Weight (kg)
                  <input name="personal_information.weight" defaultValue={data.personal_information?.weight ?? ''} type="number" min="0.01" max="9999.99" step="0.01" />
                </label>
                <label>Contact Number
                  <input name="personal_information.contact_number" defaultValue={data.personal_information?.contact_number ?? ''} type="tel" maxLength={50} />
                </label>
              </div>
            </section>

            <section>
              <h2>Family Background</h2>
              <div className="grid gap-[18px] sm:grid-cols-2">
                <label>Father’s Name
                  <input name="personal_information.father_name" defaultValue={data.personal_information?.father_name ?? ''} type="text" />
                </label>
                <label>Father’s Occupation
                  <input name="personal_information.father_occupation" defaultValue={data.personal_information?.father_occupation ?? ''} type="text" />
                </label>
                <label>Mother’s Name
                  <input name="personal_information.mother_name" defaultValue={data.personal_information?.mother_name ?? ''} type="text" />
                </label>
                <label>Mother’s Occupation
                  <input name="personal_information.mother_occupation" defaultValue={data.personal_information?.mother_occupation ?? ''} type="text" />
                </label>
                <label>Spouse
                  <input name="personal_information.spouse_name" defaultValue={data.personal_information?.spouse_name ?? ''} type="text" />
                </label>
                <label>Number of Children
                  <input name="personal_information.number_of_children" defaultValue={data.personal_information?.number_of_children ?? ''} type="number" min="0" />
                </label>
                <label>Spouse’s Date of Birth
                  <input name="personal_information.spouse_birthdate" defaultValue={data.personal_information?.spouse_birthdate ?? ''} type="date" />
                </label>
                <label>Spouse’s Place of Birth
                  <input name="personal_information.spouse_birthplace" defaultValue={data.personal_information?.spouse_birthplace ?? ''} type="text" />
                </label>
                <label>Spouse’s Occupation
                  <input name="personal_information.spouse_occupation" defaultValue={data.personal_information?.spouse_occupation ?? ''} type="text" />
                </label>
                <label>Languages / Dialects
                  <textarea name="personal_information.language" defaultValue={data.personal_information?.language ?? ''} maxLength={2000} />
                </label>
              </div>
            </section>

            <section>
              <h2>Government Identifiers</h2>
              <div className="grid gap-[18px] sm:grid-cols-2">
                <label>SSS Number
                  <input name="government_identifiers.sss_number" defaultValue={data.government_identifiers?.sss_number ?? ''} type="text" pattern="[0-9]{9,10}" placeholder="9 or 10 digits" title="9 or 10 digits" />
                </label>
                <label>Pag-IBIG Number
                  <input name="government_identifiers.pagibig_number" defaultValue={data.government_identifiers?.pagibig_number ?? ''} type="text" pattern="[0-9]{12}" placeholder="12 digits" title="12 digits" />
                </label>
                <label>PhilHealth Number
                  <input name="government_identifiers.philhealth_number" defaultValue={data.government_identifiers?.philhealth_number ?? ''} type="text" pattern="[0-9]{12}" placeholder="12 digits" title="12 digits" />
                </label>
                <label>TIN Number
                  <input name="government_identifiers.tin_number" defaultValue={data.government_identifiers?.tin_number ?? ''} type="text" pattern="[0-9]{9}-[0-9]{3}" placeholder="123456789-000" title="123456789-000" />
                </label>
              </div>
            </section>

            <section>
              <h2>Emergency Contact</h2>
              <div className="grid gap-[18px] sm:grid-cols-2">
                <label>Emergency Contact Person
                  <input name="personal_information.emergency_contact" defaultValue={data.personal_information?.emergency_contact ?? ''} type="text" />
                </label>
                <label>Relationship
                  <input name="personal_information.emergency_contact_relationship" defaultValue={data.personal_information?.emergency_contact_relationship ?? ''} type="text" />
                </label>
                <label>Emergency Contact Number
                  <input name="personal_information.emergency_contact_number" defaultValue={data.personal_information?.emergency_contact_number ?? ''} type="tel" maxLength={50} />
                </label>
                <label>Emergency Contact Address
                  <textarea name="personal_information.emergency_contact_address" defaultValue={data.personal_information?.emergency_contact_address ?? ''} maxLength={2000} />
                </label>
              </div>
            </section>

            <section>
              <h2>Educational Background</h2>
              {!data.educational_background.length && <p>No education records are linked to this worker’s application.</p>}
              {data.educational_background.map((row, i) => (
                <fieldset key={row.id} className="min-w-0">
                  <legend className="mb-3 text-sm font-medium">{row.level}</legend>
                  <div className="grid gap-[18px] sm:grid-cols-2 md:grid-cols-3">
                    <label>School<input name={`educational_background.${i}.school`} defaultValue={row.school ?? ''} /></label>
                    <label>From (year)<input name={`educational_background.${i}.from_year`} type="number" min="1000" max="9999" defaultValue={row.from_year ?? ''} /></label>
                    <label>To (year)<input name={`educational_background.${i}.to_year`} type="number" min="1000" max="9999" defaultValue={row.to_year ?? ''} /></label>
                    <label className="sm:col-span-2">Degree / Course<input name={`educational_background.${i}.course`} defaultValue={row.course ?? ''} /></label>
                    <label>Graduated
                      <select name={`educational_background.${i}.graduated`} defaultValue={String(row.graduated)}>
                        <option value="true">Yes</option><option value="false">No</option>
                      </select>
                    </label>
                  </div>
                </fieldset>
              ))}
            </section>

            <section>
              <h2>Employment History</h2>
              {!data.employment_history.length && <p>No employment history is linked to this worker’s application.</p>}
              {data.employment_history.map((row, i) => (
                <fieldset key={row.id} className="grid min-w-0 gap-[18px] md:grid-cols-3">
                  <legend className="sr-only">Employment {i + 1}</legend>
                  <label>Company<input required name={`employment_history.${i}.company_name`} defaultValue={row.company_name} /></label>
                  <label>From<input name={`employment_history.${i}.start_date`} type="date" defaultValue={row.start_date ?? ''} /></label>
                  <label>To<input name={`employment_history.${i}.end_date`} type="date" defaultValue={row.end_date ?? ''} /></label>
                  <label className="col-span-full">Reason for Leaving<textarea name={`employment_history.${i}.reason_for_leaving`} defaultValue={row.reason_for_leaving ?? ''} maxLength={2000} /></label>
                </fieldset>
              ))}
            </section>

            <section>
              <h2>Deployment Details</h2>
              {deployment ? <div className="grid gap-[18px] sm:grid-cols-2 md:grid-cols-3">
                <label>Client Factory
                  <select name="deployment.company_id" defaultValue={deployment.company_id} required disabled={!referenceData}>
                    {!referenceData?.companies.some(c => c.id === deployment.company_id) && <option value={deployment.company_id}>{deployment.company?.company_name ?? 'Current client'}</option>}
                    {referenceData?.companies.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
                  </select>
                </label>
                <label>Position
                  <input name="deployment.position" list="staff-positions" defaultValue={deployment.position ?? ''} />
                  <datalist id="staff-positions">{referenceData?.positions.map(p => <option key={p.id} value={p.name} />)}</datalist>
                </label>
                <label>Department<input name="deployment.department" defaultValue={deployment.department ?? ''} /></label>
                <label>Contract Start<input name="deployment.contract_start" type="date" defaultValue={deployment.contract_start ?? ''} /></label>
                <label>Contract End<input name="deployment.contract_end" type="date" defaultValue={deployment.contract_end ?? ''} /></label>
                <label>Date Hired<input name="deployment.hired_at" type="date" defaultValue={deployment.hired_at ?? ''} /></label>
                <label>Employment Status
                  <select name="deployment.employment_status" defaultValue={deployment.employment_status}>
                    <option>Trainee</option><option>Regular</option>
                  </select>
                </label>
              </div> : <p>No deployment is linked to this record.</p>}
            </section>
          </fieldset>
          <p className="mt-5 text-sm text-[#525252]">Changes update the worker’s record and future Dispatch Forms. Sign the printed form by hand.</p>
          {message && <p role="alert" className="mt-4 text-sm text-[#b42318]">{message}</p>}
          <footer className="mt-6 flex justify-end gap-3">
            <button type="button" disabled={saving} onClick={onClose} className="h-12 w-[140px] rounded-[10px] font-medium hover:bg-white">Cancel</button>
            <button type="submit" disabled={saving} className="h-12 w-[200px] rounded-[10px] bg-[#f54a00] text-[15px] font-medium text-white hover:bg-[#d43f00] disabled:opacity-60">{saving ? 'Saving…' : 'Save Changes'}</button>
          </footer>
        </form>}
      </div>
    </main>
  )
}
