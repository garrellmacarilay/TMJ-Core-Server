import { useState, useEffect } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  useHrRecords,
  useCreateHrRecord,
  useUpdateHrRecord,
  useUpdateHrRequirement,
  useHrReference,
  useHrRecord
} from '@/modules/employees/hooks/useHrRecords'
import { useRole } from '@/employees/hooks/useRole'
import type { HrDeploymentRecordWithRequirements, HrReferenceData, HrDeploymentDetail, AuditLogRow, ComplianceBadge } from '@/modules/employees/api/hr.api'
import Modal from '@/shared/components/Modal'
import AlertBanner from '@/shared/components/AlertBanner'
import IdCardPreviewModal from '@/modules/employees/components/IdCardPreviewModal'
import CoePreviewModal from '@/modules/employees/components/CoePreviewModal'
import ProfileMenu from '@/shared/components/ProfileMenu'
import ArchiveWorkerModal from './ArchiveWorkerModal'
import ExtendContractModal from './ExtendContractModal'
import DeploymentRecordSelect from './DeploymentRecordSelect'

const logoImage = '/images/archived-workers-4041/logo.png'
const profileImage = '/images/archived-workers-4041/profile.png'
const dashboardIcon = '/images/archived-workers-4041/dashboard.svg'
const deploymentIcon = '/images/archived-workers-4041/deployment.svg'
const accountsIcon = '/images/archived-workers-4041/accounts.svg'
const reportsIcon = '/images/archived-workers-4041/reports.svg'
const collapseIcon = '/images/archived-workers-4041/collapse.svg'
const archiveIcon = '/images/archived-workers-4041/archive.svg'
const searchIcon = '/images/deployment-records-4538/search.svg'
const filterIcon = '/images/deployment-records-4538/filter.svg'
const regularIcon = '/images/deployment-records-4538/regular.svg'
const doneIcon = '/images/deployment-records-4538/done.svg'
const pendingIcon = '/images/deployment-records-4538/pending.svg'
const traineeIcon = '/images/deployment-records-4538/trainee.svg'
const failedIcon = '/images/deployment-records-4538/failed.svg'
const menuIcon = '/images/deployment-records-4538/menu.svg'
const bulletIcon = '/images/deployment-records-4538/bullet.svg'
const factoryIcon = '/images/manager-dashboard/factory.svg'

type RecordStatus = 'Regular' | 'Trainee'
type ViewState = 'list' | 'detail'

/** US-4.2: compliance badges are derived server-side (Compliant / Pending /
 *  At Risk / Failed) and rendered here; the list no longer guesses. */
function StatusPill({ type, value }: { type: 'deployment' | 'compliance'; value: RecordStatus | string }) {
  const config = type === 'deployment'
    ? { Regular: [regularIcon, 'text-[#0f66c7]'], Trainee: [traineeIcon, 'text-[#088078]'] }[value as RecordStatus]
    : {
        Compliant: [doneIcon, 'text-[#17a34a]'],
        Pending: [pendingIcon, 'text-[#6b6b70]'],
        'At Risk': [pendingIcon, 'text-[#d97706]'],
        Failed: [failedIcon, 'text-[#db2626]'],
      }[value as string] ?? [pendingIcon, 'text-[#6b6b70]']
  return (
    <span className="inline-flex h-[37px] w-[120px] items-center justify-center gap-[7px] rounded-[20px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-sm font-medium">
      <img src={config[0]} alt="" className={`h-4 w-4 ${value === 'Pending' ? 'animate-[spin_2s_linear_infinite]' : ''}`} />
      <span className={config[1]}>{value}</span>
    </span>
  )
}

function ComplianceProgress({ total, verified }: { total: number; verified: number }) {
  const pct = total > 0 ? Math.round((verified / total) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 w-16 min-w-[40px] rounded bg-[#e2e8f0] overflow-hidden">
        <div className="h-full rounded bg-[#17a34a] transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-[#525252]">{verified}/{total}</span>
    </div>
  )
}

interface DeploymentRecordsProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

export default function DeploymentRecords({ user, onLogout, onNavigate }: DeploymentRecordsProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [companyFilter, setCompanyFilter] = useState('')
  const [complianceFilter, setComplianceFilter] = useState('')
  const [viewState, setViewState] = useState<ViewState>('list')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create')
  const [editingRecord, setEditingRecord] = useState<HrDeploymentRecordWithRequirements | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const { data: userRole } = useRole()
  const portalRole = userRole === 'HR Manager' ? 'HR Manager' : 'HR Staff'
  const navigation = portalRole === 'HR Manager'
    ? [
        ['Dashboard', dashboardIcon],
        ['Deployment Records', deploymentIcon],
        ['User Accounts', accountsIcon],
        ['Reports', reportsIcon],
      ]
    : [
        ['Dashboard', dashboardIcon],
        ['Records', deploymentIcon],
        ['Applicants', accountsIcon],
      ]
  const displayName = user.user_metadata?.full_name || 'Carlo Ramirez'

  const {
    data: recordsData,
    isLoading: recordsLoading,
    refetch: refetchRecords,
  } = useHrRecords({ search, status: statusFilter, company_id: companyFilter, compliance: (complianceFilter || undefined) as ComplianceBadge | undefined, limit: 50 })

  const { data: referenceData } = useHrReference()
  const { data: detailRecord, isError: detailError } = useHrRecord(selectedId)

  const [archiveTarget, setArchiveTarget] = useState<{ employee_id: string; employee_no: string; name: string } | null>(null)
  const [extendTarget, setExtendTarget] = useState<{ employee_id: string; name: string; company_name: string | null; contract_end: string } | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const records = recordsData?.data ?? []
  const totalCount = recordsData?.count ?? 0

  const handleCreate = () => {
    setModalMode('create')
    setEditingRecord(null)
    setShowModal(true)
  }

  const handleEdit = (record: HrDeploymentRecordWithRequirements) => {
    setModalMode('edit')
    setEditingRecord(record)
    setShowModal(true)
  }

  const workerName = (record: HrDeploymentRecordWithRequirements) =>
    [record.profile?.first_name, record.profile?.last_name].filter(Boolean).join(' ') || record.employee_no

  // US-3.11: archiving is soft (TMJ-121 archived_at); the modal requires a reason.
  const handleArchive = (record: HrDeploymentRecordWithRequirements) => {
    setArchiveTarget({ employee_id: record.employee_id, employee_no: record.employee_no, name: workerName(record) })
  }

  const handleExtend = (record: HrDeploymentRecordWithRequirements) => {
    if (!record.contract_end) return
    setExtendTarget({ employee_id: record.employee_id, name: workerName(record), company_name: record.company_name, contract_end: record.contract_end })
  }

  const handleView = (record: HrDeploymentRecordWithRequirements) => {
    setSelectedId(record.employee_id)
    setViewState('detail')
  }

  if (viewState === 'detail' && selectedId) {
    return (
      <RecordDetailView
        record={detailRecord}
        isError={detailError}
        onBack={() => setViewState('list')}
        onLogout={onLogout}
        onNavigate={onNavigate}
        user={user}
        userRole={portalRole}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
      />
    )
  }

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]">
      <aside className={`${collapsed ? 'w-20' : 'w-[240px]'} relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200`}>
        <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
          <img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
          {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main navigation">
          {navigation.map(([label, icon], idx) => (
            <button
              key={`${label}-${idx}`}
              type="button"
              onClick={() => onNavigate(label)}
              className={`flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left ${label === 'Deployment Records' || label === 'Records' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
            >
              <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
              {!collapsed && <span className="whitespace-nowrap text-sm font-medium">{label}</span>}
            </button>
          ))}
        </nav>
        <div className="flex-1" />
        <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]">
          <img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />
          {!collapsed && (
            <span className="flex flex-col whitespace-nowrap">
              <strong className="text-[13px] font-medium">{displayName}</strong>
              <span className="text-[11px] text-[#525252]">{portalRole}</span>
            </span>
          )}
        </ProfileMenu>
        <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
          <img src={collapseIcon} alt="" className={`h-3.5 w-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[1120px]">
          <header className="flex min-h-[55px] flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-[26px] font-medium">Deployment Records</h1>
              <p className="mt-1 text-sm text-[#525252]">Track worker requirements, compliance, and contract status</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {userRole === 'HR Manager' && (
                <button
                  type="button"
                  onClick={() => onNavigate('Archived Workers')}
                  className="flex h-11 items-center gap-2 rounded-[10px] border border-[#e2e8f0] bg-white px-4 text-[13px] font-medium hover:bg-[#f9f9f9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]"
                >
                  <img src={archiveIcon} alt="" className="h-[18px] w-[18px]" />
                  View Archived Workers
                </button>
              )}
              <button type="button" onClick={handleCreate} className="h-12 rounded-[10px] bg-[#f54a00] px-4 text-[15px] font-medium text-white">+ Add Record</button>
            </div>
          </header>

          {errorMsg && <AlertBanner variant="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}
          {successMsg && <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}
          <ArchiveWorkerModal
            worker={archiveTarget}
            onClose={() => setArchiveTarget(null)}
            onArchived={(name) => { setArchiveTarget(null); setSuccessMsg(`${name} was archived.`) }}
          />
          <ExtendContractModal
            worker={extendTarget}
            onClose={() => setExtendTarget(null)}
            onExtended={(name, end) => { setExtendTarget(null); setSuccessMsg(`${name}'s contract now ends ${end}.`) }}
          />

          <div className="flex h-12 flex-wrap items-center gap-3 py-3">
            <label className="flex h-8 w-[280px] items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-2.5">
              <img src={searchIcon} alt="" className="h-4 w-4" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, ID, or department"
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#525252]"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[13px] outline-none focus:border-[#f54a00]"
              aria-label="Filter by employment status"
            >
              <option value="">All statuses</option>
              <option value="Trainee">Trainee</option>
              <option value="Regular">Regular</option>
            </select>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="h-9 max-w-[220px] rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[13px] outline-none focus:border-[#f54a00]"
              aria-label="Filter by client factory"
            >
              <option value="">All factories</option>
              {referenceData?.companies.map((c) => (
                <option key={c.id} value={c.id}>{c.company_name}</option>
              ))}
            </select>
            <select
              value={complianceFilter}
              onChange={(e) => setComplianceFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[13px] outline-none focus:border-[#f54a00]"
              aria-label="Filter by compliance status"
            >
              <option value="">All compliance</option>
              <option value="Compliant">Compliant</option>
              <option value="Pending">Pending</option>
              <option value="At Risk">At Risk</option>
              <option value="Failed">Failed</option>
            </select>
            <div className="flex-1" />
            <button
              type="button"
              onClick={() => { setStatusFilter(''); setCompanyFilter(''); setComplianceFilter('') }}
              disabled={!statusFilter && !companyFilter && !complianceFilter}
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-medium ${(!statusFilter && !companyFilter && !complianceFilter) ? 'border-[#e2e8f0] text-[#a3a3a3] cursor-not-allowed' : 'border-[#f54a00] text-[#f54a00] hover:bg-[#feefe9]'}`}
            >
              <img src={filterIcon} alt="" className="h-4 w-4" />
              Reset Filters
            </button>
          </div>

          <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
            <div className="overflow-x-auto">
              {recordsLoading ? (
                <div className="flex h-64 items-center justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
                </div>
              ) : (
                <div className="min-w-[960px]">
                  <div className="grid h-[45px] grid-cols-[40px_220px_190px_130px_130px_150px_44px] items-center bg-[#f9f9f9] px-5 text-[11px] font-medium text-[#525252]">
                    <span />
                    {['WORKER', 'FACTORY', 'STATUS', 'COMPLIANCE', 'CONTRACT ENDS', ''].map((heading) => (
                      <span key={heading}>{heading}</span>
                    ))}
                  </div>
                  {records.map((record) => (
                    <div key={record.employee_id} className="grid h-[66px] grid-cols-[40px_220px_190px_130px_130px_150px_44px] items-center border-b border-[#e2e8f0] px-5 hover:bg-[#fbfbfb]">
                      <span className="h-[18px] w-[18px] rounded border-[1.4px] border-[#e2e8f0] bg-white" />
                      <div className="flex flex-col gap-0.5">
                        <strong className="text-sm font-medium">
                          {record.profile?.first_name} {record.profile?.last_name}
                        </strong>
                        <span className="text-xs text-[#525252]">{record.employee_no}</span>
                      </div>
                      <span className="w-[170px] rounded-[14px] border border-[#e2e8f0] px-2.5 py-1 text-center text-xs text-[#525252] truncate">
                        {record.company_name || 'Unassigned'}
                      </span>
                      <StatusPill type="deployment" value={record.employment_status} />
                      <div className="flex items-center gap-2">
                        <ComplianceProgress total={record.requirements.total} verified={record.requirements.verified} />
                        <StatusPill type="compliance" value={record.compliance} />
                      </div>
                      <span className={`text-[13px] ${record.requirements.expired > 0 || record.requirements.expiring_soon > 0 ? 'font-medium text-[#db2626]' : 'text-[#525252]'}`}>
                        {record.contract_end ? new Date(record.contract_end).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                        {record.requirements.expired > 0 && <span className="ml-1">· {record.requirements.expired} expired</span>}
                        {record.requirements.expiring_soon > 0 && <span className="ml-1">· {record.requirements.expiring_soon} expiring</span>}
                      </span>
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`Actions for ${workerName(record)} (${record.employee_no})`}
                          onClick={() => setOpenMenuId(openMenuId === record.employee_id ? null : record.employee_id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#f2f2f2]"
                        >
                          <img src={menuIcon} alt="" className="h-[18px] w-[18px]" />
                        </button>
                        {openMenuId === record.employee_id && (
                          <div className="absolute right-0 top-8 z-10 w-32 rounded-lg border border-[#e2e8f0] bg-white p-1 text-xs shadow-lg">
                            <button
                              type="button"
                              className="w-full rounded px-2 py-1.5 text-left hover:bg-[#f8f8f8]"
                              onClick={() => { setOpenMenuId(null); handleView(record) }}
                            >
                              View record
                            </button>
                            <button
                              type="button"
                              className="w-full rounded px-2 py-1.5 text-left hover:bg-[#f8f8f8]"
                              onClick={() => { setOpenMenuId(null); handleEdit(record) }}
                            >
                              Edit
                            </button>
                            {record.status !== 'Ended' && record.contract_end && (
                              <button
                                type="button"
                                className="w-full rounded px-2 py-1.5 text-left hover:bg-[#f8f8f8]"
                                onClick={() => { setOpenMenuId(null); handleExtend(record) }}
                              >
                                Extend Contract
                              </button>
                            )}
                            <button
                              type="button"
                              className="w-full rounded px-2 py-1.5 text-left text-[#db2626] hover:bg-[#fef2f2]"
                              onClick={() => { setOpenMenuId(null); handleArchive(record) }}
                            >
                              Archive
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {records.length === 0 && (
                    <div className="py-12 text-center text-[#525252]">No deployment records found.</div>
                  )}
                </div>
              )}
            </div>
            <div className="flex h-[46px] items-center justify-between border-t border-[#e2e8f0] px-5 py-3 text-xs">
              <span className="text-[#525252]">{records.length} of {totalCount} record(s)</span>
            </div>
          </section>

          <section className="mt-4 flex flex-col gap-3.5 rounded-xl border border-[#e2e8f0] bg-white px-6 py-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
            <h2 className="text-lg font-medium">Activity Log</h2>
            {records.slice(0, 3).map((record) => (
              <div key={record.employee_id} className="flex min-h-[30px] items-center gap-2.5 py-2">
                <img src={bulletIcon} alt="" className="h-1.5 w-1.5" />
                <p className="flex-1 text-[13px]">
                  <strong className="font-medium">{displayName}</strong> accessed worker record for {record.profile?.first_name} {record.profile?.last_name}
                </p>
                <span className="text-xs text-[#525252]">{record.updated_at ? new Date(record.updated_at).toLocaleDateString() : 'recently'}</span>
              </div>
            ))}
          </section>
        </div>
      </main>

      <RecordFormModal
        open={showModal}
        mode={modalMode}
        initialRecord={editingRecord}
        onClose={() => setShowModal(false)}
        referenceData={referenceData}
        onSuccess={() => {
          setShowModal(false)
          refetchRecords()
        }}
      />
    </div>
  )
}

interface RecordFormModalProps {
  open: boolean
  mode: 'create' | 'edit'
  initialRecord?: HrDeploymentRecordWithRequirements | null
  onClose: () => void
  referenceData?: HrReferenceData
  onSuccess: () => void
}

// US-3.11 AC3: the audit trail is the read-only historical record of every
// modification. Before/after pairs are rendered from the JSONB `old_values` /
// `new_values` the server snapshots for each mutation, so HR can see exactly
// what changed and when — no edit affordances are rendered anywhere.
function AuditEntry({ entry }: { entry: AuditLogRow }) {
  const changedKeys = Object.keys({
    ...(entry.new_values ?? {}),
    ...(entry.old_values ?? {}),
  }) as (keyof NonNullable<AuditLogRow['old_values']> | string)[]

  return (
    <div className="text-xs flex flex-col gap-1">
      <div className="flex justify-between font-medium">
        <span>{entry.actor?.first_name} {entry.actor?.last_name}</span>
        <span className="text-[#a3a3a3]">{new Date(entry.created_at).toLocaleString()}</span>
      </div>
      <span className="text-[#525252]">
        {entry.action} · {entry.module}
      </span>
      {changedKeys.length > 0 && (
        <dl className="mt-1 rounded-lg bg-[#f9f9f9] px-2.5 py-2 flex flex-col gap-1">
          {changedKeys.map((key) => {
            const before = (entry.old_values as Record<string, unknown> | null)?.[key]
            const after = (entry.new_values as Record<string, unknown> | null)?.[key]
            if (before === after) return null
            return (
              <div key={String(key)} className="flex flex-col">
                <dt className="text-[10px] uppercase tracking-wide text-[#525252]">{String(key)}</dt>
                <dd className="text-[#0d0d0d]">
                  <span className="line-through text-[#a3a3a3]">{formatAuditValue(before)}</span>
                  {' → '}
                  <span>{formatAuditValue(after)}</span>
                </dd>
              </div>
            )
          })}
        </dl>
      )}
    </div>
  )
}

function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function RecordFormModal({ open, mode, initialRecord, onClose, referenceData, onSuccess }: RecordFormModalProps) {
  const [employeeNo, setEmployeeNo] = useState('')
  const [employmentStatus, setEmploymentStatus] = useState<'Trainee' | 'Regular'>('Trainee')
  const [companyId, setCompanyId] = useState('')
  const [position, setPosition] = useState('')
  const [department, setDepartment] = useState('')
  const [contractStart, setContractStart] = useState('')
  const [contractEnd, setContractEnd] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const createMutation = useCreateHrRecord()
  const updateMutation = useUpdateHrRecord()

  useEffect(() => {
    if (!open) return
    setEmployeeNo(mode === 'edit' ? initialRecord?.employee_no ?? '' : '')
    setEmploymentStatus(mode === 'edit' ? initialRecord?.employment_status ?? 'Trainee' : 'Trainee')
    setCompanyId(mode === 'edit' ? initialRecord?.company_id ?? '' : '')
    setPosition(mode === 'edit' ? initialRecord?.position ?? '' : '')
    setDepartment(mode === 'edit' ? initialRecord?.department ?? '' : '')
    setContractStart(mode === 'edit' ? initialRecord?.contract_start?.slice(0, 10) ?? '' : '')
    setContractEnd(mode === 'edit' ? initialRecord?.contract_end?.slice(0, 10) ?? '' : '')
    setSubmitError(null)
  }, [open, mode, initialRecord])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError(null)
    try {
      if (mode === 'create') {
        const result = await createMutation.mutateAsync({
          employee_no: employeeNo,
          employment_status: employmentStatus,
          company_id: companyId,
          position,
          department,
          contract_start: contractStart || null,
          contract_end: contractEnd || null,
        })
        if (result.error) {
          setSubmitError(result.error)
          return
        }
      } else if (initialRecord) {
        const result = await updateMutation.mutateAsync({
          id: initialRecord.employee_id,
          payload: {
            employment_status: employmentStatus,
            company_id: companyId,
            position,
            department,
            contract_start: contractStart || null,
            contract_end: contractEnd || null,
          },
        })
        if (result.error) {
          setSubmitError(result.error)
          return
        }
      }
      onSuccess()
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'An unexpected error occurred')
    } finally {
      setSubmitting(false)
    }
  }

  const fullName = initialRecord
    ? [initialRecord.profile?.first_name, initialRecord.profile?.last_name].filter(Boolean).join(' ')
    : ''
  const companyOptions = (referenceData?.companies ?? []).map((company) => ({ value: company.id, label: company.company_name }))
  const positionOptions = (referenceData?.positions ?? []).map((item) => ({ value: item.name, label: item.name }))
  if (position && !positionOptions.some((option) => option.value === position)) positionOptions.unshift({ value: position, label: position })

  return (
    <Modal open={open} onClose={onClose} className="max-w-[560px] rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div]:p-0 [&>div>div]:mt-0">
      <form onSubmit={handleSubmit} className="flex flex-col gap-[25px] overflow-visible p-7 font-sans">
        <header className="flex h-8 items-center justify-between">
          <h2 className="text-xl font-medium text-black">{mode === 'create' ? 'Add Deployment Record' : 'Edit Deployment Record'}</h2>
          <button type="button" onClick={onClose} aria-label="Close deployment record form" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
            <img src="/images/deployment-records-4538/close.svg" alt="" className="h-[22px] w-[22px]" />
          </button>
        </header>

        {submitError && <AlertBanner variant="error" message={submitError} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Full Name
            <input value={fullName} readOnly placeholder="Resolved from worker profile" className="h-[42px] rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm font-normal text-[#525252] outline-none" />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Worker ID
            <input value={employeeNo} onChange={(event) => setEmployeeNo(event.target.value)} readOnly={mode === 'edit'} required placeholder="EMP-1048" className="h-[42px] rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm font-normal text-[#525252] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20 read-only:bg-[#f9f9f9]" />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DeploymentRecordSelect label="Client Factory" value={companyId} options={companyOptions} placeholder="Select client factory" required onChange={setCompanyId} />
          <DeploymentRecordSelect label="Position" value={position} options={positionOptions} placeholder="Select position" onChange={setPosition} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Contract Start
            <input type="date" value={contractStart} onChange={(event) => setContractStart(event.target.value)} className="h-[42px] rounded-lg border border-[#e2e8f0] px-3 text-sm font-normal text-[#525252] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20" />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Contract End
            <input type="date" value={contractEnd} onChange={(event) => setContractEnd(event.target.value)} className="h-[42px] rounded-lg border border-[#e2e8f0] px-3 text-sm font-normal text-[#525252] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20" />
          </label>
        </div>

        <fieldset>
          <legend className="mb-2.5 text-[13px] font-medium text-black">Deployment Status</legend>
          <div className="flex gap-2.5">
            {(['Trainee', 'Regular'] as const).map((status) => {
              const selected = employmentStatus === status
              return (
                <button key={status} type="button" aria-pressed={selected} onClick={() => setEmploymentStatus(status)} className={`rounded-[22px] p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00] ${selected ? 'border-2 border-[#f54a00]' : 'border-2 border-transparent opacity-50'}`}>
                  <StatusPill type="deployment" value={status} />
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="flex h-[50px] gap-3">
          <button type="button" onClick={onClose} disabled={submitting} className="w-[140px] rounded-[10px] text-base font-medium text-[#171717] hover:bg-[#f8f8f8] disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={submitting} className="flex-1 rounded-[10px] bg-[#f54a00] text-[15px] font-medium text-white hover:bg-[#d43f00] disabled:opacity-50">
            {submitting ? 'Saving…' : mode === 'create' ? 'Add Record' : 'Save Record'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function RecordDetailView({ record, isError, onBack, onLogout, onNavigate, user, userRole, collapsed, setCollapsed }: {
  record: HrDeploymentDetail | null | undefined
  isError: boolean
  onBack: () => void
  onLogout: () => void
  onNavigate: (page: string) => void
  user: User
  userRole: string
  collapsed: boolean
  setCollapsed: (v: boolean) => void
}) {
  const [statusFilter, setStatusFilter] = useState('')
  const navigation = userRole === 'HR Manager'
    ? [['Dashboard', dashboardIcon], ['Deployment Records', deploymentIcon], ['User Accounts', accountsIcon], ['Reports', reportsIcon]]
    : [['Dashboard', dashboardIcon], ['Records', deploymentIcon], ['Applicants', accountsIcon]]
  const [showIdCardModal, setShowIdCardModal] = useState(false)
  const [showCoeModal, setShowCoeModal] = useState(false)
  const updateReqMutation = useUpdateHrRequirement()

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] font-sans">
        <div className="text-center">
          <p className="text-sm font-medium text-[#db2626]">Failed to load record details.</p>
          <button type="button" onClick={onBack} className="mt-3 text-sm font-medium text-[#f54a00]">← Back to records</button>
        </div>
      </div>
    )
  }

  if (!record) return <div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" /></div>

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]">
      <aside className={`${collapsed ? 'w-20' : 'w-[240px]'} relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200`}>
        <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
          <img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
          {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main navigation">
          {navigation.map(([label, icon], idx) => (
            <button key={`${label}-${idx}`} type="button" onClick={() => onNavigate(label)} className={`flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left ${label === 'Deployment Records' || label === 'Records' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}>
              <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
              {!collapsed && <span className="whitespace-nowrap text-sm font-medium">{label}</span>}
            </button>
          ))}
        </nav>
        <div className="flex-1" />
        <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]">
          <img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />
          {!collapsed && <span className="flex flex-col whitespace-nowrap"><strong className="text-[13px] font-medium">{user.user_metadata?.full_name}</strong><span className="text-[11px] text-[#525252]">{userRole}</span></span>}
        </ProfileMenu>
        <button type="button" onClick={() => setCollapsed(!collapsed)} className="absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
          <img src={collapseIcon} alt="" className={`h-3.5 w-3.5 ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[1120px]">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={onBack} className="text-sm font-medium text-[#525252] hover:text-[#f54a00]">← Back</button>
            <h1 className="text-2xl font-medium">{record.profile?.first_name} {record.profile?.last_name}</h1>
          </div>

          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <div className="flex flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                <h2 className="text-lg font-medium mb-4">Personal Information</h2>
                <div className="grid grid-cols-2 gap-y-4 text-sm">
                  <div><span className="text-xs text-[#525252] block">Employee No.</span><strong>{record.employee_no}</strong></div>
                  <div><span className="text-xs text-[#525252] block">Contact</span><strong>{record.personal_information?.contact_number || '—'}</strong></div>
                  <div><span className="text-xs text-[#525252] block">Birth Date</span><strong>{record.personal_information?.birth_date || '—'}</strong></div>
                  <div><span className="text-xs text-[#525252] block">Gender</span><strong>{record.personal_information?.gender || '—'}</strong></div>
                  <div className="col-span-2"><span className="text-xs text-[#525252] block">Address</span><strong>{record.personal_information?.address || '—'}</strong></div>
                </div>
              </section>

              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-medium">Compliance Checklist</h2>
                  <input value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} placeholder="Filter status" className="rounded-md border border-[#e2e8f0] px-2 py-1 text-xs outline-none" />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] text-xs text-[#525252] font-medium">
                        <th className="py-2 px-1">Requirement</th>
                        <th className="py-2 px-1">Status</th>
                        <th className="py-2 px-1">Expiry</th>
                        <th className="py-2 px-1">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2e8f0]">
                      {record.requirements.filter((r: any) => !statusFilter || r.status === statusFilter).map((req: any) => (
                        <tr key={req.id} className="hover:bg-[#fbfbfb]">
                          <td className="py-3 px-1 font-medium">{req.requirement_name}</td>
                          <td className="py-3 px-1">
                            <select
                              value={req.status}
                              onChange={(e) => updateReqMutation.mutate({ employeeId: record.employee_id, requirementId: req.id, payload: { status: e.target.value } })}
                              className="rounded border border-[#e2e8f0] text-xs py-0.5 px-1"
                            >
                              {['Pending', 'Submitted', 'Verified', 'Rejected', 'Expired'].map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </td>
                          <td className="py-3 px-1 text-[#525252]">{req.expiration_date ? new Date(req.expiration_date).toLocaleDateString() : '—'}</td>
                          <td className="py-3 px-1 text-[#525252] truncate max-w-[100px]">{req.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <div className="flex flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                <h2 className="text-base font-medium mb-4 flex items-center gap-2"><img src={factoryIcon} alt="" className="h-4 w-4" />Deployment</h2>
                <div className="flex flex-col gap-3 text-sm">
                  <div><span className="text-xs text-[#525252] block">Client Factory</span><strong>{record.company_name}</strong></div>
                  <div><span className="text-xs text-[#525252] block">Status</span><StatusPill type="deployment" value={record.employment_status} /></div>
                  <div><span className="text-xs text-[#525252] block">Position</span><strong>{record.position}</strong></div>
                </div>
                {userRole === 'HR Staff' && (
                  <>
                    <button type="button" onClick={() => setShowIdCardModal(true)} className="mt-4 h-10 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f8f8f8]">
                      Generate {record.employment_status} ID
                    </button>
                    <button type="button" onClick={() => setShowCoeModal(true)} className="mt-2 h-10 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f8f8f8]">
                      Generate Certificate of Employment
                    </button>
                  </>
                )}
              </section>

              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                <h2 className="text-base font-medium mb-1">Audit Log</h2>
                <p className="text-xs text-[#525252] mb-4">Read-only history — every change to this record is versioned here.</p>
                <div className="flex flex-col gap-4">
                  {(record.audit ?? []).slice(0, 10).map((entry) => (
                    <AuditEntry key={entry.id} entry={entry} />
                  ))}
                  {(record.audit ?? []).length === 0 && (
                    <p className="text-xs text-[#525252]">No recorded changes yet.</p>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      {userRole === 'HR Staff' && (
        <>
          <IdCardPreviewModal open={showIdCardModal} employeeId={record.employee_id} onClose={() => setShowIdCardModal(false)} />
          <CoePreviewModal open={showCoeModal} employeeId={record.employee_id} onClose={() => setShowCoeModal(false)} />
        </>
      )}
    </div>
  )
}
