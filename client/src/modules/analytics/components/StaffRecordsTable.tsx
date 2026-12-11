import { useEffect, useRef, useState } from 'react'
import type { HrDeploymentRecordWithRequirements as Worker } from '@/modules/employees/api/hr.api'
import StatusPill from '@/modules/employees/components/RecordStatusPill'
import DeploymentRecordActionsMenu from './DeploymentRecordActionsMenu'
import './StaffRecordsTable.css'

export const STAFF_PAGE_SIZE = 10
const icons = '/images/staff-records-5203/'

interface Props {
  records: Worker[]
  count: number
  page: number
  onPage: (page: number) => void
  loading: boolean
  error: boolean
  onRetry: () => void
  onView: (worker: Worker) => void
  onEdit: (worker: Worker) => void
  onExtend: (worker: Worker) => void
  onArchive: (worker: Worker) => void
  onId: (worker: Worker) => void
  onCoe: (worker: Worker) => void
  onDispatch: (worker: Worker) => void
  onForm: (worker: Worker) => void
}

export default function StaffRecordsTable({
  records, count, page, onPage, loading, error, onRetry, onView, onEdit, onExtend, onArchive, onId, onCoe, onDispatch, onForm,
}: Props) {
  const [menu, setMenu] = useState<string | null>(null)
  const paging = useRef(false)
  const pageIndicator = useRef<HTMLSpanElement>(null)
  const retry = useRef<HTMLButtonElement>(null)
  const pages = Math.max(1, Math.ceil(count / STAFF_PAGE_SIZE))
  const first = (page - 1) * STAFF_PAGE_SIZE + 1
  useEffect(() => {
    if (loading || !paging.current) return
    paging.current = false
    // An uncached page unmounts the pager. Respect focus if the user moved on.
    if (document.activeElement === document.body) (error ? retry.current : pageIndicator.current)?.focus()
  }, [loading, page, error])
  return <section className="staff-records-panel" aria-label="Worker records">
    {loading ? <p className="staff-records-state" role="status">Loading worker records…</p>
      : error ? <div className="staff-records-state" role="alert">Worker records could not be loaded.
        <button type="button" ref={retry} className="underline" onClick={onRetry}>Try again</button></div>
      : <>
        <table className="staff-records-table" aria-label="Worker records">
          <thead><tr>{['Worker', 'FACTORY', 'STATUS', 'COMPLIANCE', 'GENERATE'].map(label => <th scope="col" key={label}>{label}</th>)}<th scope="col"><span className="sr-only">Manage</span></th></tr></thead>
          <tbody>{records.map(worker => {
            const name = [worker.profile?.first_name, worker.profile?.last_name].filter(Boolean).join(' ') || worker.employee_no
            const label = `${name} (${worker.employee_no})`
            return <tr key={worker.employee_id}>
              <td><button type="button" className="tmj-dr-worker" onClick={() => onView(worker)}>
                <strong>{name}</strong><span>{worker.employee_no}</span>
              </button></td>
              <td><span className="tmj-dr-factory" title={worker.company_name || undefined}>{worker.company_name || 'Unassigned'}</span></td>
              <td><StatusPill staff type="deployment" value={worker.status === 'Ended' ? 'Ended' : worker.employment_status} /></td>
              <td><StatusPill staff type="compliance" value={worker.compliance} /></td>
              <td><div className="staff-records-actions">
                <button type="button" onClick={() => onId(worker)} aria-label={`Generate ID for ${label}`}><img src={icons + 'id.svg'} alt="" />ID</button>
                <button type="button" onClick={() => onCoe(worker)} aria-label={`Generate Certificate of Employment for ${label}`}><img src={icons + 'coe.svg'} alt="" />COE</button>
                <button type="button" onClick={() => onDispatch(worker)} aria-label={`Preview Dispatch Slip for ${label}`}><img src={icons + 'dispatch.svg'} alt="" />Dispatch</button>
                <button type="button" onClick={() => onForm(worker)} aria-label={`Generate Dispatch Form for ${label}`}><img src={icons + 'form.svg'} alt="" />Form</button>
              </div></td>
              <td><div className="tmj-dr-action-cell" onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null)
              }} onKeyDown={event => {
                if (event.key === 'Escape') { setMenu(null); event.currentTarget.querySelector('button')?.focus() }
              }}>
                <button type="button" className="tmj-dr-action-button" aria-label={`Actions for ${label}`} aria-expanded={menu === worker.employee_id}
                  onClick={() => setMenu(menu === worker.employee_id ? null : worker.employee_id)}>
                  <img src="/images/deployment-records-4538/menu.svg" alt="" width="18" height="18" />
                </button>
                {menu === worker.employee_id && <DeploymentRecordActionsMenu workerLabel={label}
                  canExtend={worker.status !== 'Ended' && Boolean(worker.contract_end)}
                  onEdit={() => { setMenu(null); onEdit(worker) }} onExtend={() => { setMenu(null); onExtend(worker) }}
                  onArchive={() => { setMenu(null); onArchive(worker) }} />}
              </div></td>
            </tr>
          })}</tbody>
        </table>
        {records.length === 0 && <p className="staff-records-state" role="status">No worker records found.</p>}
        <footer className="staff-records-footer">
          <span aria-live="polite">{count ? `${first}–${first + records.length - 1} of ${count} workers` : '0 workers'}</span>
          <nav aria-label="Records pagination"><span ref={pageIndicator} tabIndex={-1}>Page {page} of {pages}</span><div>
            {([['First', 1], ['Previous', page - 1], ['Next', page + 1], ['Last', pages]] as const).map(([label, target]) => (
              <button type="button" key={label} aria-label={`${label} page`} disabled={target < 1 || target > pages || target === page}
                onClick={() => { paging.current = true; onPage(target) }}>
                <img src={icons + label.toLowerCase() + '.svg'} alt="" />
              </button>
            ))}
          </div></nav>
        </footer>
      </>}
  </section>
}
