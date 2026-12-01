import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useEmployeeMaster, useClientMaster, useHrReference, useCatalogPositions, useSaveCatalogEntry } from '@/modules/employees/hooks/useHrRecords'
import CatalogEntryModal from './CatalogEntryModal'
import { useRole } from '@/employees/hooks/useRole'
import ProfileMenu from '@/shared/components/ProfileMenu'
import type { EmployeeMasterRow, ClientMasterRow, EmployeeSortColumn, ClientSortColumn } from '@/modules/employees/api/hr.api'
import AlertBanner from '@/shared/components/AlertBanner'
import { downloadCsv } from '@/shared/utils/exportCsv'

/**
 * US-3.9: Master List Management — centralized Employee and Client/Factory
 * master lists with server-side search + sorting, status/factory filtering,
 * and CSV export for offline filing.
 *
 * Distinct from Deployment Records (US-3.1): that view is the day-to-day CRUD
 * workflow scoped to deployed workers; this is the authoritative roster —
 * every employee (including archived/Inactive profiles and never-deployed
 * ones) and every client factory with worker rollups.
 */

const logoImage = '/images/archived-workers-4041/logo.png'
const profileImage = '/images/archived-workers-4041/profile.png'
const dashboardIcon = '/images/archived-workers-4041/dashboard.svg'
const deploymentIcon = '/images/archived-workers-4041/deployment.svg'
const accountsIcon = '/images/archived-workers-4041/accounts.svg'
const collapseIcon = '/images/archived-workers-4041/collapse.svg'
const searchIcon = '/images/deployment-records-4538/search.svg'

type MasterTab = 'employees' | 'companies' | 'positions'
type SortDirection = 'asc' | 'desc'

const PROFILE_STATUSES = ['Active', 'Inactive', 'Suspended'] as const

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Click-through sort header: cycles asc → desc (re-click = flip). */
function SortHeader({
  label,
  column,
  activeColumn,
  direction,
  onSort,
  className,
}: {
  label: string
  column: string
  activeColumn: string
  direction: SortDirection
  onSort: (column: string) => void
  className?: string
}) {
  const active = activeColumn === column
  return (
    <button
      type="button"
      onClick={() => onSort(column)}
      className={`flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide ${active ? 'text-[#f54a00]' : 'text-[#525252] hover:text-[#0d0d0d]'} ${className ?? ''}`}
      aria-label={`Sort by ${label}`}
    >
      {label}
      <span aria-hidden className="text-[9px] leading-none">{active ? (direction === 'asc' ? '▲' : '▼') : '↕'}</span>
    </button>
  )
}

function StatusPill({ value }: { value: string | null }) {
  const styles: Record<string, string> = {
    Active: 'bg-emerald-50 text-emerald-700',
    Inactive: 'bg-[#f2f2f2] text-[#525252]',
    Suspended: 'bg-red-50 text-red-600',
    Trainee: 'bg-[#e6f5f3] text-[#088078]',
    Regular: 'bg-[#e8f0fb] text-[#0f66c7]',
    Ended: 'bg-[#f2f2f2] text-[#525252]',
  }
  return (
    <span className={`inline-flex h-7 items-center justify-center rounded-[14px] px-2.5 text-xs font-medium ${value && styles[value] ? styles[value] : 'bg-[#f2f2f2] text-[#525252]'}`}>
      {value || '—'}
    </span>
  )
}

interface MasterListProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

export default function MasterList({ user, onLogout, onNavigate }: MasterListProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [tab, setTab] = useState<MasterTab>('employees')
  const [catalogEntry, setCatalogEntry] = useState<{ kind: 'company' | 'position'; id?: string; values: Record<string, string | null> } | null>(null)
  const [catalogNotice, setCatalogNotice] = useState<{ variant: 'success' | 'error'; message: string } | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [companyFilter, setCompanyFilter] = useState('')
  const [empSort, setEmpSort] = useState<EmployeeSortColumn>('employee_no')
  const [empDirection, setEmpDirection] = useState<SortDirection>('asc')
  const [clientSort, setClientSort] = useState<ClientSortColumn>('company_name')
  const [clientDirection, setClientDirection] = useState<SortDirection>('asc')

  const { data: userRole } = useRole()
  const displayName = user.user_metadata?.full_name || 'HR Staff'

  // Debounce search so typing doesn't fire a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  // A stale term typed under one tab shouldn't silently filter the other —
  // reset it on tab switch so the input always reflects the active query.
  useEffect(() => {
    setSearch('')
    setDebouncedSearch('')
  }, [tab])

  const employees = useEmployeeMaster({
    search: debouncedSearch || undefined,
    status: statusFilter || undefined,
    company_id: companyFilter || undefined,
    sort: empSort,
    direction: empDirection,
  })
  const clients = useClientMaster({
    search: debouncedSearch || undefined,
    sort: clientSort,
    direction: clientDirection,
  })
  const { data: referenceData } = useHrReference()
  const positions = useCatalogPositions(tab === 'positions')
  const togglePosition = useSaveCatalogEntry()
  const positionRows = (positions.data ?? []).filter((row) =>
    !debouncedSearch || row.name.toLowerCase().includes(debouncedSearch.toLowerCase()))

  const employeeRows = employees.data?.data ?? []
  const employeeCount = employees.data?.count ?? 0
  const clientRows = clients.data?.data ?? []
  const clientCount = clients.data?.count ?? 0

  const handleEmployeeSort = (column: string) => {
    const col = column as EmployeeSortColumn
    if (col === empSort) {
      setEmpDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setEmpSort(col)
      setEmpDirection('asc')
    }
  }

  const handleClientSort = (column: string) => {
    const col = column as ClientSortColumn
    if (col === clientSort) {
      setClientDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setClientSort(col)
      setClientDirection('asc')
    }
  }

  const handleExport = () => {
    if (tab === 'employees') {
      downloadCsv(
        `TMJ-Employee-Master-List-${new Date().toISOString().slice(0, 10)}`,
        ['Employee No.', 'Name', 'Status', 'Employment', 'Client Factory', 'Position', 'Department', 'Contract End', 'Assignments'],
        employeeRows,
        (row: EmployeeMasterRow) => [
          row.employee_no,
          row.full_name,
          row.profile_status ?? '',
          row.employment_status,
          row.company_name ?? '',
          row.position ?? '',
          row.department ?? '',
          row.contract_end ? row.contract_end.slice(0, 10) : '',
          row.deployment_count,
        ]
      )
    } else {
      downloadCsv(
        `TMJ-Client-Factory-Master-List-${new Date().toISOString().slice(0, 10)}`,
        ['Company Name', 'Manager', 'Address', 'Contact Person', 'Contact Number', 'Active Workers', 'Total Workers'],
        clientRows,
        (row: ClientMasterRow) => [
          row.company_name,
          row.manager_name ?? '',
          row.address ?? '',
          row.contact_person ?? '',
          row.contact_number ?? '',
          row.active_workers,
          row.total_workers,
        ]
      )
    }
  }

  const sidebarNav = (
    <aside className={`${collapsed ? 'w-20' : 'w-[240px]'} relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200`}>
      <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
        <img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
        {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
      </div>
      <nav className="flex flex-col gap-1" aria-label="Main navigation">
        {[
          ['Dashboard', dashboardIcon],
          ['Records', deploymentIcon],
          ['Applicants', accountsIcon],
        ].map(([label, icon], idx) => (
          <button
            key={`${label}-${idx}`}
            type="button"
            onClick={() => onNavigate(label)}
            className="flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left text-black hover:bg-[#f8f8f8]"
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
            <span className="text-[11px] text-[#525252]">{userRole || 'HR Staff'}</span>
          </span>
        )}
      </ProfileMenu>
      <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
        <img src={collapseIcon} alt="" className={`h-3.5 w-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
      </button>
    </aside>
  )

  const listError = tab === 'employees' ? employees.error : tab === 'companies' ? clients.error : positions.error
  const listLoading = tab === 'employees' ? employees.isLoading : tab === 'companies' ? clients.isLoading : positions.isLoading

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]">
      {sidebarNav}

      <main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[1120px]">
          <header className="flex min-h-[55px] flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-[26px] font-medium">Master Lists</h1>
              <p className="mt-1 text-sm text-[#525252]">Centralized rosters of employees, client factories, and positions</p>
            </div>
            <div className="flex gap-2">
              {tab !== 'employees' && (
                <button
                  type="button"
                  onClick={() => setCatalogEntry({ kind: tab === 'companies' ? 'company' : 'position', values: {} })}
                  className="h-11 rounded-[10px] bg-[#f54a00] px-4 text-[13px] font-medium text-white hover:bg-[#d43f00]"
                >
                  {tab === 'companies' ? '+ Add Client Factory' : '+ Add Position'}
                </button>
              )}
              {tab !== 'positions' && (
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={listLoading || (tab === 'employees' ? employeeRows.length === 0 : clientRows.length === 0)}
                  className="h-11 rounded-[10px] border border-[#e2e8f0] bg-white px-4 text-[13px] font-medium hover:bg-[#f8f8f8] disabled:opacity-50"
                >
                  Export CSV
                </button>
              )}
            </div>
          </header>

          {/* Tab switch */}
          <div className="mt-4 flex gap-1 rounded-[10px] border border-[#e2e8f0] bg-white p-1 w-fit">
            {(['employees', 'companies', 'positions'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`h-9 rounded-lg px-4 text-[13px] font-medium ${tab === t ? 'bg-[#feefe9] text-[#f54a00]' : 'text-[#525252] hover:bg-[#f8f8f8]'}`}
              >
                {t === 'employees' ? 'Employees' : t === 'companies' ? 'Clients / Factories' : 'Positions'}
              </button>
            ))}
          </div>

          <CatalogEntryModal
            entry={catalogEntry}
            onClose={() => setCatalogEntry(null)}
            onSaved={(message) => { setCatalogEntry(null); setCatalogNotice({ variant: 'success', message }) }}
          />
          {catalogNotice && (
            <div className="mt-4" aria-live="polite">
              <AlertBanner variant={catalogNotice.variant} message={catalogNotice.message} onDismiss={() => setCatalogNotice(null)} />
            </div>
          )}

          {listError && (
            <div className="mt-4">
              <AlertBanner variant="error" message={listError.message || 'Failed to load the master list.'} />
            </div>
          )}

          {/* Search + filters */}
          <div className="mt-4 flex h-12 flex-wrap items-center gap-3 py-3">
            <label className="flex h-8 w-[280px] items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-2.5">
              <img src={searchIcon} alt="" className="h-4 w-4" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tab === 'employees' ? 'Search by name or employee no.' : tab === 'companies' ? 'Search by company name' : 'Search positions'}
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#525252]"
              />
            </label>
            {tab === 'employees' && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[13px] outline-none focus:border-[#f54a00]"
                  aria-label="Filter by profile status"
                >
                  <option value="">All statuses</option>
                  {PROFILE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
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
                {(statusFilter || companyFilter) && (
                  <button
                    type="button"
                    onClick={() => { setStatusFilter(''); setCompanyFilter('') }}
                    className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium text-[#f54a00] hover:bg-[#f8f8f8]"
                  >
                    Reset filters
                  </button>
                )}
              </>
            )}
          </div>

          {/* Table */}
          <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
            <div className="overflow-x-auto">
              {listLoading ? (
                <div className="flex h-64 items-center justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
                </div>
              ) : tab === 'employees' ? (
                <div className="min-w-[900px]">
                  <div className="grid h-[45px] grid-cols-[150px_240px_120px_110px_200px_150px_120px_110px] items-center gap-x-2 bg-[#f9f9f9] px-5">
                    <SortHeader label="Employee No." column="employee_no" activeColumn={empSort} direction={empDirection} onSort={handleEmployeeSort} />
                    <SortHeader label="Name" column="full_name" activeColumn={empSort} direction={empDirection} onSort={handleEmployeeSort} />
                    <SortHeader label="Status" column="employment_status" activeColumn={empSort} direction={empDirection} onSort={handleEmployeeSort} />
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Profile</span>
                    <SortHeader label="Client Factory" column="company_name" activeColumn={empSort} direction={empDirection} onSort={handleEmployeeSort} />
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Position</span>
                    <SortHeader label="Contract End" column="contract_end" activeColumn={empSort} direction={empDirection} onSort={handleEmployeeSort} />
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Assignments</span>
                  </div>
                  {employeeRows.map((row) => (
                    <div key={row.employee_id} className="grid h-[60px] grid-cols-[150px_240px_120px_110px_200px_150px_120px_110px] items-center gap-x-2 border-b border-[#e2e8f0] px-5 hover:bg-[#fbfbfb]">
                      <span className="text-[13px] text-[#525252]">{row.employee_no}</span>
                      <div className="flex min-w-0 flex-col">
                        <strong className="truncate text-sm font-medium">{row.full_name}</strong>
                        <span className="truncate text-xs text-[#525252]">{row.department || '—'}</span>
                      </div>
                      <StatusPill value={row.deployment_status === 'Ended' ? 'Ended' : row.employment_status} />
                      <StatusPill value={row.profile_status} />
                      <span className="truncate rounded-[14px] border border-[#e2e8f0] px-2.5 py-1 text-center text-xs text-[#525252]">{row.company_name || 'Unassigned'}</span>
                      <span className="truncate text-[13px] text-[#525252]">{row.position || '—'}</span>
                      <span className="text-[13px] text-[#525252]">{formatDate(row.contract_end)}</span>
                      <span className="text-[13px] text-[#525252]">{row.deployment_count}</span>
                    </div>
                  ))}
                  {employeeRows.length === 0 && (
                    <div className="py-12 text-center text-[#525252]">No employees found{debouncedSearch || statusFilter || companyFilter ? ' matching the current filters' : ''}.</div>
                  )}
                </div>
              ) : tab === 'positions' ? (
                <div className="min-w-[700px]">
                  <div className="grid h-[45px] grid-cols-[240px_1fr_110px_150px] items-center gap-x-2 bg-[#f9f9f9] px-5">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Position</span>
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Description</span>
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Status</span>
                    <span className="sr-only">Actions</span>
                  </div>
                  {positionRows.map((row) => (
                    <div key={row.id} className="grid h-[60px] grid-cols-[240px_1fr_110px_150px] items-center gap-x-2 border-b border-[#e2e8f0] px-5 hover:bg-[#fbfbfb]">
                      <strong className="truncate text-sm font-medium">{row.name}</strong>
                      <span className="truncate text-[13px] text-[#525252]">{row.description || '—'}</span>
                      <StatusPill value={row.active ? 'Active' : 'Inactive'} />
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setCatalogEntry({ kind: 'position', id: row.id, values: { name: row.name, description: row.description } })}
                          aria-label={`Edit ${row.name}`}
                          className="text-[13px] font-medium text-[#f54a00] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={togglePosition.isPending}
                          onClick={() => togglePosition.mutate(
                            { kind: 'position', id: row.id, values: { active: !row.active } },
                            {
                              onSuccess: () => setCatalogNotice({ variant: 'success', message: `${row.name} is now ${row.active ? 'inactive' : 'active'}.` }),
                              onError: (err) => setCatalogNotice({ variant: 'error', message: err.message }),
                            },
                          )}
                          aria-label={`${row.active ? 'Deactivate' : 'Activate'} ${row.name}`}
                          className="text-[13px] font-medium text-[#525252] hover:underline disabled:opacity-50"
                        >
                          {row.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  ))}
                  {positionRows.length === 0 && (
                    <div className="py-12 text-center text-[#525252]">No positions found{debouncedSearch ? ' matching the search' : ''}.</div>
                  )}
                </div>
              ) : (
                <div className="min-w-[940px]">
                  <div className="grid h-[45px] grid-cols-[240px_200px_260px_180px_150px_130px_130px_70px] items-center gap-x-2 bg-[#f9f9f9] px-5">
                    <SortHeader label="Company" column="company_name" activeColumn={clientSort} direction={clientDirection} onSort={handleClientSort} />
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Manager</span>
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Address</span>
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Contact Person</span>
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Contact No.</span>
                    <SortHeader label="Active Workers" column="active_workers" activeColumn={clientSort} direction={clientDirection} onSort={handleClientSort} />
                    <SortHeader label="Total Workers" column="total_workers" activeColumn={clientSort} direction={clientDirection} onSort={handleClientSort} />
                    <span className="sr-only">Actions</span>
                  </div>
                  {clientRows.map((row) => (
                    <div key={row.id} className="grid h-[60px] grid-cols-[240px_200px_260px_180px_150px_130px_130px_70px] items-center gap-x-2 border-b border-[#e2e8f0] px-5 hover:bg-[#fbfbfb]">
                      <strong className="truncate text-sm font-medium">{row.company_name}</strong>
                      <span className="truncate text-[13px] text-[#525252]">{row.manager_name || '—'}</span>
                      <span className="truncate text-[13px] text-[#525252]">{row.address || '—'}</span>
                      <span className="truncate text-[13px] text-[#525252]">{row.contact_person || '—'}</span>
                      <span className="truncate text-[13px] text-[#525252]">{row.contact_number || '—'}</span>
                      <span className="text-[13px] font-medium">{row.active_workers}</span>
                      <span className="text-[13px] text-[#525252]">{row.total_workers}</span>
                      <button
                        type="button"
                        onClick={() => setCatalogEntry({ kind: 'company', id: row.id, values: { company_name: row.company_name, manager_name: row.manager_name, address: row.address, contact_person: row.contact_person, contact_number: row.contact_number } })}
                        aria-label={`Edit ${row.company_name}`}
                        className="text-[13px] font-medium text-[#f54a00] hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                  {clientRows.length === 0 && (
                    <div className="py-12 text-center text-[#525252]">No client factories found{debouncedSearch ? ' matching the current filters' : ''}.</div>
                  )}
                </div>
              )}
            </div>
            <div className="flex h-[46px] items-center justify-between border-t border-[#e2e8f0] px-5 py-3 text-xs">
              <span className="text-[#525252]">
                {tab === 'employees'
                  ? `${employeeRows.length} of ${employeeCount} employee(s)`
                  : tab === 'companies'
                    ? `${clientRows.length} of ${clientCount} client/factory(ies)`
                    : `${positionRows.length} position(s)`}
              </span>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
