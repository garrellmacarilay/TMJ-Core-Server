import { useState, useEffect, type CSSProperties } from 'react'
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
import DeploymentRecordsFilterModal from './DeploymentRecordsFilterModal'
import DeploymentRecordActionsMenu from './DeploymentRecordActionsMenu'
import './DeploymentRecords.css'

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
const factoryIcon = '/images/manager-dashboard/factory.svg'
const paginationIcons = [
  '/images/deployment-records-4538/first-page.svg',
  '/images/deployment-records-4538/previous-page.svg',
  '/images/deployment-records-4538/next-page.svg',
  '/images/deployment-records-4538/last-page.svg',
]

type RecordStatus = 'Regular' | 'Trainee'
type ViewState = 'list' | 'detail'

/** US-4.2: compliance badges are derived server-side (Compliant / Pending /
 *  At Risk / Failed) and rendered here; the list no longer guesses. */
function StatusPill({ type, value }: { type: 'deployment' | 'compliance'; value: RecordStatus | string }) {
  const config = type === 'deployment'
    ? ({ Regular: [regularIcon, 'text-[#0f66c7]'], Trainee: [traineeIcon, 'text-[#088078]'], Ended: [pendingIcon, 'text-[#6b6b70]'] } as Record<string, [string, string]>)[value] ?? [pendingIcon, 'text-[#6b6b70]']
    : {
        Compliant: [doneIcon, 'text-[#17a34a]'],
        Pending: [pendingIcon, 'text-[#6b6b70]'],
        'At Risk': [pendingIcon, 'text-[#d97706]'],
        Failed: [failedIcon, 'text-[#db2626]'],
      }[value as string] ?? [pendingIcon, 'text-[#6b6b70]']
  return (
    <span className="tmj-dr-pill inline-flex h-[37px] w-[120px] items-center justify-center gap-[7px] rounded-[20px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-sm font-medium">
      <img src={config[0]} alt="" className={`tmj-dr-pill__icon h-4 w-4 ${value === 'Pending' ? 'animate-[spin_2s_linear_infinite]' : ''}`} />
      <span className={config[1]}>{value}</span>
    </span>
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
  const [showFilters, setShowFilters] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const { data: userRole, isLoading: roleLoading } = useRole()
  const portalRole = userRole === 'HR Manager' || userRole === 'HR Staff' ? userRole : null
  const displayName = user.user_metadata?.full_name || 'Carlo Ramirez'

  const {
    data: recordsData,
    isLoading: recordsLoading,
    isError: recordsError,
    refetch: refetchRecords,
  } = useHrRecords({ search, status: statusFilter, company_id: companyFilter, compliance: (complianceFilter || undefined) as ComplianceBadge | undefined, limit: 50 })

  const { data: referenceData } = useHrReference()
  const { data: detailRecord, isError: detailError } = useHrRecord(selectedId)

  const [archiveTarget, setArchiveTarget] = useState<{ employee_id: string; employee_no: string; name: string } | null>(null)
  const [extendTarget, setExtendTarget] = useState<{ employee_id: string; name: string; company_name: string | null; contract_end: string } | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [menuStyle, setMenuStyle] = useState<CSSProperties>({})

  // Open the row menu at a fixed viewport position below the trigger (above it when the
  // viewport has no room), so the table's scroll container can't clip it at any table size.
  const toggleMenu = (employeeId: string, trigger: HTMLElement) => {
    if (openMenuId === employeeId) { setOpenMenuId(null); return }
    const rect = trigger.getBoundingClientRect()
    const right = window.innerWidth - rect.right
    // ponytail: 150px is the 3-item menu height; measure the menu if items are ever added.
    setMenuStyle(rect.bottom + 150 > window.innerHeight
      ? { position: 'fixed', top: 'auto', bottom: window.innerHeight - rect.top + 4, right }
      : { position: 'fixed', top: rect.bottom + 4, right })
    setOpenMenuId(employeeId)
  }

  // Close the row-action menu on Escape (focus back to its trigger), any click outside it,
  // or scroll/resize (its fixed position would no longer match the row).
  useEffect(() => {
    if (!openMenuId) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenuKeepingFocus(openMenuId) }
    const onDown = (e: MouseEvent) => {
      if (!(e.target as Element).closest('[role="menu"], [data-actions-trigger]')) setOpenMenuId(null)
    }
    const close = () => setOpenMenuId(null)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [openMenuId])

  // The clicked menu item unmounts when the menu closes, which would leave the dialog's
  // "return focus here" target as <body>. Park focus on the row's Actions button first.
  const closeMenuKeepingFocus = (employeeId: string) => {
    document.querySelector<HTMLElement>(`[data-actions-trigger][data-record-id="${CSS.escape(employeeId)}"]`)?.focus()
    setOpenMenuId(null)
  }

  const records = recordsData?.data ?? []
  const totalCount = recordsData?.count ?? 0

  if (!portalRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] font-sans text-sm text-[#525252]">
        {roleLoading ? 'Loading deployment records…' : 'Unable to resolve this portal role.'}
      </div>
    )
  }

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
    <div className="tmj-deployment-records flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]">
      <aside data-collapsed={collapsed} className={`${collapsed ? 'w-20' : 'w-[240px]'} tmj-dr-sidebar relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200`}>
        <div className="tmj-dr-logo flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
          <img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
          {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
        </div>
        <nav className="tmj-dr-nav flex flex-col gap-1" aria-label="Main navigation">
          {navigation.map(([label, icon], idx) => (
            <button
              key={`${label}-${idx}`}
              type="button"
              onClick={() => onNavigate(label)}
              className={`tmj-dr-nav__item flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left ${label === 'Deployment Records' || label === 'Records' ? 'is-active bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
            >
              <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
              {!collapsed && <span className="whitespace-nowrap text-sm font-medium">{label}</span>}
            </button>
          ))}
        </nav>
        <div className="tmj-dr-sidebar__spacer flex-1" />
        <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="tmj-dr-profile flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]">
          <img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />
          {!collapsed && (
            <span className="flex flex-col whitespace-nowrap">
              <strong className="text-[13px] font-medium">{displayName}</strong>
              <span className="text-[11px] text-[#525252]">{portalRole}</span>
            </span>
          )}
        </ProfileMenu>
        <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="tmj-dr-collapse absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
          <img src={collapseIcon} alt="" className={`h-3.5 w-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      <main className="tmj-dr-main min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-10">
        <div className="tmj-dr-content mx-auto max-w-[1120px]">
          <header className="tmj-dr-header flex min-h-[55px] flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="tmj-dr-heading">
              <h1 id="tmj-dr-page-title" tabIndex={-1} className="text-[26px] font-medium outline-none">Deployment Records</h1>
              <p className="mt-1 text-sm text-[#525252]">Track worker requirements, compliance, and contract status</p>
            </div>
            <div className="tmj-dr-header-actions flex flex-wrap gap-3">
              {portalRole === 'HR Manager' && (
                <button
                  type="button"
                  onClick={() => onNavigate('Archived Workers')}
                  className="tmj-dr-archived-button flex h-11 items-center gap-2 rounded-[10px] border border-[#e2e8f0] bg-white px-4 text-[13px] font-medium hover:bg-[#f9f9f9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]"
                >
                  <img src={archiveIcon} alt="" className="h-[18px] w-[18px]" />
                  View Archived Workers
                </button>
              )}
              {/* Client Factories and Master List of Positions are child pages of Records for HR Staff. */}
              {portalRole === 'HR Staff' && (
                <button
                  type="button"
                  onClick={() => onNavigate('Master Lists')}
                  className="tmj-dr-archived-button flex h-11 items-center gap-2 rounded-[10px] border border-[#e2e8f0] bg-white px-4 text-[13px] font-medium hover:bg-[#f9f9f9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]"
                >
                  <img src={factoryIcon} alt="" className="h-[18px] w-[18px]" />
                  Master Lists
                </button>
              )}
              <button type="button" onClick={handleCreate} className="tmj-dr-add-button h-12 rounded-[10px] bg-[#f54a00] px-4 text-[15px] font-medium text-white">+ Add Record</button>
            </div>
          </header>

          {errorMsg && <AlertBanner variant="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}
          {successMsg && <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}
          <ArchiveWorkerModal
            worker={archiveTarget}
            onClose={() => setArchiveTarget(null)}
            onArchived={(name) => {
              setArchiveTarget(null)
              setSuccessMsg(`${name} was archived.`)
              // The archived row (and its Actions button) leaves the list, so move focus to the
              // page heading after the dialog has restored focus, rather than letting it fall to <body>.
              setTimeout(() => document.getElementById('tmj-dr-page-title')?.focus(), 0)
            }}
          />
          <ExtendContractModal
            worker={extendTarget}
            onClose={() => setExtendTarget(null)}
            onExtended={(name, end) => { setExtendTarget(null); setSuccessMsg(`${name}'s contract now ends ${end}.`) }}
          />
          <DeploymentRecordsFilterModal
            open={showFilters}
            status={statusFilter}
            compliance={complianceFilter}
            companyId={companyFilter}
            companies={referenceData?.companies ?? []}
            onClose={() => setShowFilters(false)}
            onApply={(filters) => {
              setStatusFilter(filters.status)
              setComplianceFilter(filters.compliance)
              setCompanyFilter(filters.companyId)
              setShowFilters(false)
            }}
          />

          <div className="tmj-dr-filterbar flex min-h-12 flex-wrap items-center gap-3 px-4 py-2">
            <label className="tmj-dr-search flex h-8 w-[280px] items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-2.5">
              <img src={searchIcon} alt="" className="h-4 w-4" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, ID, or department"
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#525252]"
              />
            </label>
            <div className="tmj-dr-filterbar__spacer flex-1" />
            <button
              type="button"
              onClick={() => setShowFilters(true)}
              className={`tmj-dr-filter-button flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00] ${statusFilter || companyFilter || complianceFilter ? 'is-active border-[#f54a00] bg-[#feefe9] text-[#f54a00]' : 'border-[#e2e8f0] text-black hover:bg-white'}`}
            >
              <img src={filterIcon} alt="" className="h-4 w-4" />
              Filters
            </button>
          </div>

          <section className="tmj-dr-table-card overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
            <div className="tmj-dr-table-scroll overflow-x-auto">
              {recordsLoading ? (
                <div className="flex h-64 items-center justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
                </div>
              ) : recordsError ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 px-6 text-center" role="alert">
                  <p className="text-sm font-medium text-[#db2626]">Deployment records could not be loaded.</p>
                  <button type="button" onClick={() => refetchRecords()} className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[13px] font-medium hover:bg-[#f8f8f8]">Try again</button>
                </div>
              ) : (
                <div className="tmj-dr-table min-w-[960px]">
                  <div className="tmj-dr-table-row tmj-dr-table-row--header grid h-[45px] grid-cols-[40px_220px_190px_130px_130px_150px_44px] items-center justify-between bg-[#f9f9f9] px-5 text-[11px] font-medium text-[#525252]">
                    <input
                      type="checkbox"
                      aria-label="Select all deployment records"
                      checked={records.length > 0 && records.every((record) => selectedIds.has(record.employee_id))}
                      onChange={(event) => setSelectedIds(event.target.checked ? new Set(records.map((record) => record.employee_id)) : new Set())}
                      className="tmj-dr-checkbox h-[18px] w-[18px] rounded border-[#e2e8f0] accent-[#f54a00]"
                    />
                    {['WORKER', 'FACTORY', 'STATUS', 'COMPLIANCE', 'CONTRACT ENDS', ''].map((heading) => (
                      <span key={heading}>{heading}</span>
                    ))}
                  </div>
                  {records.map((record) => (
                    <div key={record.employee_id} className="tmj-dr-table-row grid h-[66px] grid-cols-[40px_220px_190px_130px_130px_150px_44px] items-center justify-between border-b border-[#e2e8f0] px-5 hover:bg-[#fbfbfb]">
                      <input
                        type="checkbox"
                        aria-label={`Select ${workerName(record)} (${record.employee_no})`}
                        checked={selectedIds.has(record.employee_id)}
                        onChange={(event) => setSelectedIds((current) => {
                          const next = new Set(current)
                          if (event.target.checked) next.add(record.employee_id)
                          else next.delete(record.employee_id)
                          return next
                        })}
                        className="tmj-dr-checkbox h-[18px] w-[18px] rounded border-[#e2e8f0] accent-[#f54a00]"
                      />
                      <button type="button" onClick={() => handleView(record)} className="tmj-dr-worker flex flex-col gap-0.5 text-left focus-visible:rounded focus-visible:outline-2 focus-visible:outline-[#f54a00]">
                        <strong className="text-sm font-medium text-black hover:text-[#f54a00]">
                          {record.profile?.first_name} {record.profile?.last_name}
                        </strong>
                        <span className="text-xs text-[#525252]">{record.employee_no}</span>
                      </button>
                      <span className="tmj-dr-factory w-[170px] rounded-[14px] border border-[#e2e8f0] px-2.5 py-1 text-center text-xs text-[#525252] truncate">
                        {record.company_name || 'Unassigned'}
                      </span>
                      <StatusPill type="deployment" value={record.status === 'Ended' ? 'Ended' : record.employment_status} />
                      <StatusPill type="compliance" value={record.compliance} />
                      <span className="tmj-dr-contract text-[13px] text-black">
                        {record.contract_end ? new Date(record.contract_end).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                      </span>
                      <div className="tmj-dr-action-cell relative">
                        <button
                          type="button"
                          data-actions-trigger
                          data-record-id={record.employee_id}
                          aria-label={`Actions for ${workerName(record)} (${record.employee_no})`}
                          aria-haspopup="menu"
                          aria-expanded={openMenuId === record.employee_id}
                          onClick={(event) => toggleMenu(record.employee_id, event.currentTarget)}
                          className="tmj-dr-action-button flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#f2f2f2]"
                        >
                          <img src={menuIcon} alt="" className="h-[18px] w-[18px]" />
                        </button>
                        {openMenuId === record.employee_id && (
                          <DeploymentRecordActionsMenu
                            workerLabel={`${workerName(record)} (${record.employee_no})`}
                            style={menuStyle}
                            onDismiss={() => closeMenuKeepingFocus(record.employee_id)}
                            canExtend={record.status !== 'Ended' && Boolean(record.contract_end)}
                            onEdit={() => { closeMenuKeepingFocus(record.employee_id); handleEdit(record) }}
                            onExtend={() => { closeMenuKeepingFocus(record.employee_id); handleExtend(record) }}
                            onArchive={() => { closeMenuKeepingFocus(record.employee_id); handleArchive(record) }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                  {records.length === 0 && (
                    <div className="py-12 text-center text-[#525252]">No deployment records found.</div>
                  )}
                  <div className="tmj-dr-table-footer flex h-[46px] items-center justify-between border-t border-[#e2e8f0] px-5 text-xs">
                    <span className="text-[#525252]">{selectedIds.size} of {totalCount} row(s) selected.</span>
                    <div className="tmj-dr-pagination flex items-center gap-6">
                      <span className="font-medium text-black">Page 1 of 1</span>
                      <div className="tmj-dr-pagination__buttons flex gap-1.5">
                        {paginationIcons.map((icon) => (
                          <button key={icon} type="button" disabled aria-label="Pagination unavailable on the only page" className="flex h-7 w-7 items-center justify-center rounded-md border border-[#eceef1] opacity-50">
                            <img src={icon} alt="" className="h-3.5 w-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="tmj-dr-activity mt-4 flex flex-col gap-3.5 rounded-xl border border-[#e2e8f0] bg-white px-6 py-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
            <h2 className="text-lg font-medium">Activity Log</h2>
            <p className="py-2 text-[13px] text-[#525252]">Open a worker record to view its authoritative audit history.</p>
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
    <Modal open={open} onClose={onClose} labelledBy="tmj-dr-record-title" className="tmj-dr-dialog tmj-dr-record-dialog max-w-[560px] rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div]:p-0 [&>div>div]:mt-0">
      <form onSubmit={handleSubmit} className="tmj-dr-record-form flex flex-col gap-[25px] overflow-visible p-7 font-sans">
        <header className="tmj-dr-modal-header flex h-8 items-center justify-between">
          <h2 id="tmj-dr-record-title" className="text-xl font-medium text-black">{mode === 'create' ? 'Add Deployment Record' : 'Edit Deployment Record'}</h2>
          <button type="button" onClick={onClose} aria-label="Close deployment record form" className="tmj-dr-modal-close flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
            <img src="/images/deployment-records-4538/close.svg" alt="" className="h-[22px] w-[22px]" />
          </button>
        </header>

        {submitError && <AlertBanner variant="error" message={submitError} />}

        <div className="tmj-dr-form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="tmj-dr-field flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Full Name
            <input value={fullName} readOnly placeholder="Resolved from worker profile" className="h-[42px] rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm font-normal text-[#525252] outline-none" />
          </label>
          <label className="tmj-dr-field flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Worker ID
            <input value={employeeNo} onChange={(event) => setEmployeeNo(event.target.value)} readOnly={mode === 'edit'} required placeholder="EMP-1048" className="h-[42px] rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm font-normal text-[#525252] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20 read-only:bg-[#f9f9f9]" />
          </label>
        </div>

        <div className="tmj-dr-form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DeploymentRecordSelect label="Client Factory" value={companyId} options={companyOptions} placeholder="Select client factory" required onChange={setCompanyId} />
          <DeploymentRecordSelect label="Position" value={position} options={positionOptions} placeholder="Select position" onChange={setPosition} />
        </div>

        <div className="tmj-dr-form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="tmj-dr-field flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Contract Start
            <input type="date" value={contractStart} onChange={(event) => setContractStart(event.target.value)} className="h-[42px] rounded-lg border border-[#e2e8f0] px-3 text-sm font-normal text-[#525252] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20" />
          </label>
          <label className="tmj-dr-field flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-black">
            Contract End
            <input type="date" value={contractEnd} onChange={(event) => setContractEnd(event.target.value)} className="h-[42px] rounded-lg border border-[#e2e8f0] px-3 text-sm font-normal text-[#525252] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20" />
          </label>
        </div>

        <fieldset className="tmj-dr-status-fieldset">
          <legend className="mb-2.5 text-[13px] font-medium text-black">Deployment Status</legend>
          <div className="tmj-dr-status-options flex gap-2.5">
            {(['Trainee', 'Regular'] as const).map((status) => {
              const selected = employmentStatus === status
              return (
                <button key={status} type="button" aria-pressed={selected} onClick={() => setEmploymentStatus(status)} className={`tmj-dr-status-option rounded-[22px] p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00] ${selected ? 'is-selected border-2 border-[#f54a00]' : 'border-2 border-transparent opacity-50'}`}>
                  <StatusPill type="deployment" value={status} />
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="tmj-dr-modal-actions flex h-[50px] gap-3">
          <button type="button" onClick={onClose} disabled={submitting} className="tmj-dr-modal-cancel w-[140px] rounded-[10px] text-base font-medium text-[#171717] hover:bg-[#f8f8f8] disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={submitting} className="tmj-dr-modal-primary flex-1 rounded-[10px] bg-[#f54a00] text-[15px] font-medium text-white hover:bg-[#d43f00] disabled:opacity-50">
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
                  <div><span className="text-xs text-[#525252] block">Status</span><StatusPill type="deployment" value={record.status === 'Ended' ? 'Ended' : record.employment_status} /></div>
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
