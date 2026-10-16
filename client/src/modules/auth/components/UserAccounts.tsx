import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  useUserAccounts,
  useUserRoles,
  useCreateUserAccount,
  useUpdateUserAccount,
  useDeactivateUserAccount,
  useReactivateUserAccount,
  useDeleteUserAccount,
} from '@/modules/auth/hooks/useUserAccounts'
import type { ManagedUserAccount } from '@/modules/auth/api/userAccounts.api'
import { useRole } from '@/employees/hooks/useRole'
import AlertBanner from '@/shared/components/AlertBanner'

/**
 * US-4.6: Manage User Accounts & Roles — create, edit, deactivate/reactivate,
 * and delete system user accounts with role assignment, all audited
 * server-side (module `user_management` in the `logs` audit trail).
 *
 * RBAC notes:
 *  - The server restricts list/create/edit/deactivate/reactivate/delete to
 *    HR Manager / Owner; HR Staff accounts receive 403 and this view shows
 *    the restriction notice instead of the table.
 *  - Self-deactivation and self-deletion are blocked server-side so the
 *    acting manager can never lock themselves out mid-session.
 *  - Delete is a HARD delete (auth user + cascaded profile); the UI keeps it
 *    behind an explicit confirmation naming the account.
 */

const logoImage = 'https://www.figma.com/api/mcp/asset/d21cc855-ed4c-48a8-ba3d-004d484dac91.png'
const profileImage = 'https://www.figma.com/api/mcp/asset/32ab9829-6847-45c0-abd8-4101155f388c.png'
const dashboardIcon = 'https://www.figma.com/api/mcp/asset/6c08ff89-fc9d-4c3c-bc45-0b39ff94bdd8.svg'
const deploymentIcon = 'https://www.figma.com/api/mcp/asset/10a1ce3d-6e66-4e3e-b2ba-4430428ad280.svg'
const accountsIcon = 'https://www.figma.com/api/mcp/asset/cd2b7b85-913e-4988-a84c-4edcef18f148.svg'
const reportsIcon = 'https://www.figma.com/api/mcp/asset/1a43bf49-7463-4d52-9b5d-0a1da533da39.svg'
const collapseIcon = 'https://www.figma.com/api/mcp/asset/ec83a469-15c8-4c9d-92f6-2317c9e3bf9f.svg'
const searchIcon = 'https://www.figma.com/api/mcp/asset/631e9b41-ec7d-462e-bccb-97909efe001e.svg'
const fileIcon = 'https://www.figma.com/api/mcp/asset/689f7175-0dc8-4c7f-8bed-2744c8e77ba6.svg'

const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700',
  Inactive: 'bg-[#f2f2f2] text-[#525252]',
  Suspended: 'bg-red-50 text-red-600',
}

const ROLE_STYLES: Record<string, string> = {
  Applicant: 'bg-[#f2f2f2] text-[#525252]',
  Employee: 'bg-[#e6f5f3] text-[#088078]',
  'HR Staff': 'bg-[#e8f0fb] text-[#0f66c7]',
  'HR Manager': 'bg-[#feefe9] text-[#f54a00]',
  Owner: 'bg-[#fdf2d6] text-[#a16207]',
}

function fullName(u: ManagedUserAccount): string {
  return [u.first_name, u.middle_name, u.last_name].filter(Boolean).join(' ')
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function StatusPill({ value }: { value: string }) {
  return (
    <span className={`inline-flex h-7 items-center justify-center rounded-[14px] px-2.5 text-xs font-medium ${STATUS_STYLES[value] ?? 'bg-[#f2f2f2] text-[#525252]'}`}>
      {value}
    </span>
  )
}

function RolePill({ value }: { value: string }) {
  return (
    <span className={`inline-flex h-7 items-center justify-center rounded-[14px] px-2.5 text-xs font-medium ${ROLE_STYLES[value] ?? 'bg-[#f2f2f2] text-[#525252]'}`}>
      {value}
    </span>
  )
}

interface UserAccountsProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

interface FormState {
  email: string
  password: string
  first_name: string
  middle_name: string
  last_name: string
  role_id: string
}

const EMPTY_FORM: FormState = {
  email: '',
  password: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  role_id: '',
}

export default function UserAccounts({ user, onLogout, onNavigate }: UserAccountsProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<ManagedUserAccount | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)

  const [confirmTarget, setConfirmTarget] = useState<ManagedUserAccount | null>(null)
  const [confirmAction, setConfirmAction] = useState<'deactivate' | 'delete'>('deactivate')
  const [listError, setListError] = useState<string | null>(null)

  const { data: userRole } = useRole()
  const displayName = user.user_metadata?.full_name || 'HR Manager'
  const selfId = user.id

  const accounts = useUserAccounts()
  const roles = useUserRoles()

  const createMutation = useCreateUserAccount()
  const updateMutation = useUpdateUserAccount()
  const deactivateMutation = useDeactivateUserAccount()
  const reactivateMutation = useReactivateUserAccount()
  const deleteMutation = useDeleteUserAccount()

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 200)
    return () => clearTimeout(t)
  }, [search])

  const allUsers = accounts.data ?? []
  const visibleUsers = allUsers.filter((u) => {
    if (debouncedSearch) {
      const haystack = `${u.first_name} ${u.middle_name ?? ''} ${u.last_name} ${u.email ?? ''}`.toLowerCase()
      if (!haystack.includes(debouncedSearch)) return false
    }
    if (roleFilter && u.role_name !== roleFilter) return false
    if (statusFilter && u.status !== statusFilter) return false
    return true
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (u: ManagedUserAccount) => {
    setEditing(u)
    setForm({
      email: u.email ?? '',
      password: '',
      first_name: u.first_name,
      middle_name: u.middle_name ?? '',
      last_name: u.last_name,
      role_id: u.role_id,
    })
    setFormError(null)
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditing(null)
    setFormError(null)
  }

  const validateForm = (): string | null => {
    if (editing) {
      if (!form.first_name.trim()) return 'First name is required'
      if (!form.last_name.trim()) return 'Last name is required'
      if (!form.role_id) return 'A role must be selected'
      return null
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return 'A valid email address is required'
    }
    if (form.password.length < 8) return 'Password must be at least 8 characters'
    if (!form.first_name.trim()) return 'First name is required'
    if (!form.last_name.trim()) return 'Last name is required'
    if (!form.role_id) return 'A role must be selected'
    return null
  }

  const handleSubmit = async () => {
    const validationError = validateForm()
    if (validationError) {
      setFormError(validationError)
      return
    }
    setFormError(null)
    try {
      if (editing) {
        const result = await updateMutation.mutateAsync({
          userId: editing.id,
          payload: {
            first_name: form.first_name.trim(),
            middle_name: form.middle_name.trim() || null,
            last_name: form.last_name.trim(),
            role_id: form.role_id,
          },
        })
        if (!result.success) {
          setFormError(result.error || 'Failed to update the account')
          return
        }
      } else {
        const result = await createMutation.mutateAsync({
          email: form.email.trim(),
          password: form.password,
          first_name: form.first_name.trim(),
          middle_name: form.middle_name.trim() || null,
          last_name: form.last_name.trim(),
          role_id: form.role_id,
        })
        if (!result.success) {
          setFormError(result.error || 'Failed to create the account')
          return
        }
      }
      closeModal()
    } catch {
      setFormError('An unexpected error occurred. Please try again.')
    }
  }

  const runConfirm = async () => {
    if (!confirmTarget) return
    setListError(null)
    try {
      if (confirmAction === 'deactivate') {
        const result = await deactivateMutation.mutateAsync(confirmTarget.id)
        if (!result.success) {
          setListError(result.error || 'Failed to deactivate the account')
        }
      } else {
        const result = await deleteMutation.mutateAsync(confirmTarget.id)
        if (!result.success) {
          setListError(result.error || 'Failed to delete the account')
        }
      }
      setConfirmTarget(null)
    } catch {
      setListError('An unexpected error occurred. Please try again.')
    }
  }

  const handleReactivate = async (u: ManagedUserAccount) => {
    setListError(null)
    try {
      const result = await reactivateMutation.mutateAsync(u.id)
      if (!result.success) {
        setListError(result.error || 'Failed to reactivate the account')
      }
    } catch {
      setListError('An unexpected error occurred. Please try again.')
    }
  }

  const pending = createMutation.isPending || updateMutation.isPending || deactivateMutation.isPending || reactivateMutation.isPending || deleteMutation.isPending

  const sidebarNav = (
    <aside className={`${collapsed ? 'w-20' : 'w-[240px]'} relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200`}>
      <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
        <img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
        {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
      </div>
      <nav className="flex flex-col gap-1" aria-label="Main navigation">
        {[
          ['Dashboard', dashboardIcon],
          ['Application Review', fileIcon],
          ['Deployment Records', deploymentIcon],
          ['Master Lists', accountsIcon],
          ['User Accounts', accountsIcon],
          ['Reports', reportsIcon],
        ].map(([label, icon], idx) => (
          <button
            key={`${label}-${idx}`}
            type="button"
            onClick={() => onNavigate(label)}
            className={`flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left ${label === 'User Accounts' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
          >
            <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
            {!collapsed && <span className="whitespace-nowrap text-sm font-medium">{label}</span>}
          </button>
        ))}
      </nav>
      <div className="flex-1" />
      <button type="button" onClick={onLogout} className="flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]">
        <img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />
        {!collapsed && (
          <span className="flex flex-col whitespace-nowrap">
            <strong className="text-[13px] font-medium">{displayName}</strong>
            <span className="text-[11px] text-[#525252]">{userRole || 'HR Manager'}</span>
          </span>
        )}
      </button>
      <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
        <img src={collapseIcon} alt="" className={`h-3.5 w-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
      </button>
    </aside>
  )

  const isHrManagerOrOwner = userRole === 'HR Manager' || userRole === 'Owner'

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]">
      {sidebarNav}

      <main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[1120px]">
          <header className="flex min-h-[55px] flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-[26px] font-medium">User Accounts</h1>
              <p className="mt-1 text-sm text-[#525252]">Manage system access and role-based permissions</p>
            </div>
            {isHrManagerOrOwner && (
              <button
                type="button"
                onClick={openCreate}
                className="h-11 rounded-[10px] bg-[#f54a00] px-4 text-[13px] font-medium text-white hover:bg-[#e04300] disabled:opacity-50"
                disabled={pending}
              >
                + Add Account
              </button>
            )}
          </header>

          {!isHrManagerOrOwner && (
            <div className="mt-4">
              <AlertBanner
                variant="error"
                message="User account management is restricted to HR Manager and Owner accounts. Contact your administrator if you need changes."
              />
            </div>
          )}

          {listError && (
            <div className="mt-4">
              <AlertBanner variant="error" message={listError} />
            </div>
          )}

          {isHrManagerOrOwner && (
            <>
              {/* Filters */}
              <div className="mt-4 flex h-12 flex-wrap items-center gap-3 py-3">
                <label className="flex h-8 w-[280px] items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-2.5">
                  <img src={searchIcon} alt="" className="h-4 w-4" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name or email"
                    className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#525252]"
                  />
                </label>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[13px] outline-none focus:border-[#f54a00]"
                  aria-label="Filter by role"
                >
                  <option value="">All roles</option>
                  {(roles.data ?? []).map((r) => (
                    <option key={r.id} value={r.name}>{r.name}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[13px] outline-none focus:border-[#f54a00]"
                  aria-label="Filter by account status"
                >
                  <option value="">All statuses</option>
                  {['Active', 'Inactive', 'Suspended'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {(roleFilter || statusFilter) && (
                  <button
                    type="button"
                    onClick={() => { setRoleFilter(''); setStatusFilter('') }}
                    className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium text-[#f54a00] hover:bg-[#f8f8f8]"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              {/* Table */}
              <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <div className="overflow-x-auto">
                  {accounts.isLoading ? (
                    <div className="flex h-64 items-center justify-center">
                      <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
                    </div>
                  ) : accounts.isError ? (
                    <div className="py-12 text-center text-[#525252]">
                      Failed to load user accounts: {accounts.error?.message || 'unknown error'}
                    </div>
                  ) : (
                    <div className="min-w-[960px]">
                      <div className="grid h-[45px] grid-cols-[220px_240px_150px_130px_140px_160px] items-center gap-x-2 bg-[#f9f9f9] px-5">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Name</span>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Email</span>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Role</span>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Status</span>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Created</span>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-[#525252]">Actions</span>
                      </div>
                      {visibleUsers.map((u) => {
                        const isSelf = u.id === selfId
                        return (
                          <div key={u.id} className="grid h-[60px] grid-cols-[220px_240px_150px_130px_140px_160px] items-center gap-x-2 border-b border-[#e2e8f0] px-5 hover:bg-[#fbfbfb]">
                            <div className="flex min-w-0 flex-col">
                              <strong className="truncate text-sm font-medium">
                                {fullName(u)}{isSelf ? ' (you)' : ''}
                              </strong>
                            </div>
                            <span className="truncate text-[13px] text-[#525252]">{u.email ?? '—'}</span>
                            <RolePill value={u.role_name} />
                            <StatusPill value={u.status} />
                            <span className="text-[13px] text-[#525252]">{formatDate(u.created_at)}</span>
                            <div className="flex items-center gap-1.5">
                              {u.status === 'Active' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEdit(u)}
                                    disabled={pending}
                                    className="rounded-md border border-[#e2e8f0] px-2 py-1 text-xs font-medium text-[#0d0d0d] hover:bg-[#f8f8f8] disabled:opacity-50"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { setConfirmTarget(u); setConfirmAction('deactivate') }}
                                    disabled={pending || isSelf}
                                    title={isSelf ? 'You cannot deactivate your own account' : undefined}
                                    className="rounded-md border border-[#e2e8f0] px-2 py-1 text-xs font-medium text-[#d97706] hover:bg-[#fffbeb] disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    Deactivate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { setConfirmTarget(u); setConfirmAction('delete') }}
                                    disabled={pending || isSelf}
                                    title={isSelf ? 'You cannot delete your own account' : undefined}
                                    className="rounded-md border border-[#e2e8f0] px-2 py-1 text-xs font-medium text-[#db2626] hover:bg-[#fef2f2] disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    Delete
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleReactivate(u)}
                                    disabled={pending}
                                    className="rounded-md border border-[#e2e8f0] px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-[#f0fdf4] disabled:opacity-50"
                                  >
                                    Reactivate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { setConfirmTarget(u); setConfirmAction('delete') }}
                                    disabled={pending || isSelf}
                                    title={isSelf ? 'You cannot delete your own account' : undefined}
                                    className="rounded-md border border-[#e2e8f0] px-2 py-1 text-xs font-medium text-[#db2626] hover:bg-[#fef2f2] disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        )
                      })}
                      {visibleUsers.length === 0 && (
                        <div className="py-12 text-center text-[#525252]">
                          {allUsers.length === 0
                            ? 'No user accounts exist yet — create the first one with "+ Add Account".'
                            : 'No accounts match the current filters.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex h-[46px] items-center justify-between border-t border-[#e2e8f0] px-5 py-3 text-xs">
                  <span className="text-[#525252]">
                    {visibleUsers.length} of {allUsers.length} account(s)
                  </span>
                  <span className="text-[#525252]">Every create/edit/deactivate/delete is recorded in the audit trail.</span>
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={editing ? 'Edit user account' : 'Create user account'}>
          <div className="max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-medium">{editing ? 'Edit User Account' : 'Create User Account'}</h2>
            <p className="mt-1 text-[12px] text-[#525252]">
              {editing
                ? 'Update the account holder\'s name or reassign their role. Changes are audit-logged.'
                : 'New accounts are created immediately active; the holder signs in with the issued password.'}
            </p>

            {formError && (
              <div className="mt-3">
                <AlertBanner variant="error" message={formError} />
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-medium">First name</span>
                <input
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#f54a00]"
                  autoComplete="off"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-medium">Middle name (optional)</span>
                <input
                  value={form.middle_name}
                  onChange={(e) => setForm({ ...form, middle_name: e.target.value })}
                  className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#f54a00]"
                  autoComplete="off"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-medium">Last name</span>
                <input
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                  className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#f54a00]"
                  autoComplete="off"
                />
              </label>
              {!editing && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium">Email</span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#f54a00]"
                      autoComplete="off"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium">Initial password (min 8 characters)</span>
                    <input
                      type="password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#f54a00]"
                      autoComplete="new-password"
                    />
                  </label>
                </>
              )}
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-medium">Role</span>
                <select
                  value={form.role_id}
                  onChange={(e) => setForm({ ...form, role_id: e.target.value })}
                  className="h-10 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] outline-none focus:border-[#f54a00]"
                >
                  <option value="">Select a role…</option>
                  {(roles.data ?? []).map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={pending}
                className="h-10 rounded-[10px] border border-[#e2e8f0] px-4 text-[13px] font-medium hover:bg-[#f8f8f8] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={pending}
                className="h-10 rounded-[10px] bg-[#f54a00] px-4 text-[13px] font-medium text-white hover:bg-[#e04300] disabled:opacity-50"
              >
                {editing ? 'Save Changes' : 'Create Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate / Delete confirmation */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Confirm account action">
          <div className="w-full max-w-[440px] rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-medium">
              {confirmAction === 'deactivate' ? 'Deactivate Account' : 'Delete Account'}
            </h2>
            <p className="mt-2 text-[13px] text-[#525252]">
              {confirmAction === 'deactivate'
                ? `${fullName(confirmTarget)} will be signed out and blocked from logging in. The account and its history are preserved and can be reactivated later.`
                : `${fullName(confirmTarget)} (${confirmTarget.email ?? 'no email'}) will be PERMANENTLY deleted, together with their linked records. This cannot be undone.`}
            </p>
            {confirmAction === 'delete' && (
              <p className="mt-2 rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] text-[#db2626]">
                Prefer Deactivate for everyday access control — deletion is reserved for removing accounts in error.
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                disabled={pending}
                className="h-10 rounded-[10px] border border-[#e2e8f0] px-4 text-[13px] font-medium hover:bg-[#f8f8f8] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={runConfirm}
                disabled={pending}
                className={`h-10 rounded-[10px] px-4 text-[13px] font-medium text-white disabled:opacity-50 ${
                  confirmAction === 'delete' ? 'bg-[#db2626] hover:bg-[#c21f1f]' : 'bg-[#d97706] hover:bg-[#b45309]'
                }`}
              >
                {confirmAction === 'deactivate' ? 'Deactivate' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}