import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useWorkerDashboard, useMarkNotificationRead } from '../hooks/useWorkerDashboard'

const logoImage = 'https://www.figma.com/api/mcp/asset/d21cc855-ed4c-48a8-ba3d-004d484dac91.png'
const profileImage = 'https://www.figma.com/api/mcp/asset/32ab9829-6847-45c0-abd8-4101155f388c.png'
const bellIcon = 'https://www.figma.com/api/mcp/asset/f3456a33-61dc-417d-8f49-f75889775179.svg'
const factoryIcon = 'https://www.figma.com/api/mcp/asset/0c824705-3d4f-47c8-a5ef-fcea87ca4d5a.svg'
const doneIcon = 'https://www.figma.com/api/mcp/asset/f61d0446-7cd5-4008-a0b9-64e8476c1d1a.svg'
const pendingIcon = 'https://www.figma.com/api/mcp/asset/9eba9a8c-7ed6-40f2-9b78-ba12911405e8.svg'
const failedIcon = 'https://www.figma.com/api/mcp/asset/37f2c796-282c-43ce-9415-59ddc1082f04.svg'

interface WorkerDashboardViewProps {
  user: User
  onLogout: () => void
}

function StatusBadge({ status }: { status: string }) {
  const isVerified = status === 'Verified'
  const isPending = status === 'Pending' || status === 'Submitted'

  const bg = isVerified ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : isPending ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-red-50 text-red-700 border-red-200'
  const icon = isVerified ? doneIcon : isPending ? pendingIcon : failedIcon

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${bg}`}>
      <img src={icon} alt="" className="h-3.5 w-3.5" />
      {status}
    </span>
  )
}

export default function WorkerDashboardView({ user, onLogout }: WorkerDashboardViewProps) {
  const { data, isLoading, error } = useWorkerDashboard()
  const markRead = useMarkNotificationRead()
  const [activeTab, setActiveTab] = useState<'compliance' | 'profile' | 'notifications'>('compliance')

  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (data?.profile ? `${data.profile.first_name} ${data.profile.last_name}` : (user.user_metadata?.full_name || 'Deployed Worker'))
  const firstName = displayName.split(' ')[0]

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] font-sans">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent mx-auto mb-3" />
          <p className="text-sm font-medium text-[#525252]">Loading your compliance portal...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] font-sans p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-lg text-center">
          <h2 className="text-lg font-medium text-red-600">Failed to load portal</h2>
          <p className="mt-2 text-sm text-[#525252]">{error.message || 'Unable to retrieve your records.'}</p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-6 rounded-lg bg-[#f54a00] px-4 py-2 text-sm font-medium text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    )
  }

  const employee = data?.employee
  const deployment = data?.deployment
  const govIds = data?.government_identifiers
  const requirements = data?.requirements || []
  const notifications = data?.notifications || []

  const completedCount = requirements.filter(r => r.status === 'Verified').length
  const totalCount = requirements.length
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] text-[#0d0d0d] font-sans">
      {/* Sidebar */}
      <aside className="relative flex w-[260px] shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6">
        <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
          <img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
          <span className="whitespace-nowrap text-sm font-medium">TMJ Worker Portal</span>
        </div>
        <nav className="flex flex-col gap-1 mt-4">
          <button
            type="button"
            onClick={() => setActiveTab('compliance')}
            className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors text-sm font-medium ${activeTab === 'compliance' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
          >
            <span>Compliance Checklist</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors text-sm font-medium ${activeTab === 'profile' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
          >
            <span>My Records & Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors text-sm font-medium ${activeTab === 'notifications' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
          >
            <span>Notifications ({notifications.filter(n => !n.is_read).length})</span>
          </button>
        </nav>
        <div className="flex-1" />
        <button
          type="button"
          onClick={onLogout}
          className="flex h-[52px] w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left hover:bg-[#f8f8f8]"
        >
          <img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />
          <span className="flex flex-col whitespace-nowrap">
            <strong className="text-[13px] font-medium">{displayName}</strong>
            <span className="text-[11px] text-[#525252]">Deployed Worker</span>
          </span>
        </button>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-auto px-6 pb-12 pt-8 lg:px-12">
        <div className="mx-auto max-w-[1040px]">
          <div className="flex h-8 items-center justify-between">
            <span className="text-xs font-medium text-[#525252] uppercase tracking-wider">Employee Self-Service Portal</span>
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              aria-label="View notifications"
              className="relative flex h-8 w-8 items-center justify-center rounded-lg hover:bg-gray-100"
            >
              <img src={bellIcon} alt="" className="h-[22px] w-[22px] object-contain" />
              {notifications.some(n => !n.is_read) && (
                <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[#f54a00]" />
              )}
            </button>
          </div>

          <header className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-medium sm:text-[28px]">Welcome, {firstName}</h1>
              <p className="text-sm text-[#525252]">
                Employee No: <strong className="text-[#0d0d0d]">{employee?.employee_no || 'Pending Assignment'}</strong> | Status: <strong className="text-[#0d0d0d]">{employee?.employment_status || 'Trainee'}</strong>
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-col">
                <span className="text-xs text-[#525252]">Compliance Progress</span>
                <span className="text-lg font-bold text-[#f54a00]">{completedCount} of {totalCount} verified ({completionRate}%)</span>
              </div>
              <div className="h-10 w-10 rounded-full bg-[#feefe9] flex items-center justify-center text-[#f54a00] font-bold text-xs">
                {completionRate}%
              </div>
            </div>
          </header>

          {activeTab === 'compliance' && (
            <div className="mt-8 flex flex-col gap-6">
              {/* Deployment & Contract Expiration Banner */}
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-medium flex items-center gap-2">
                    <img src={factoryIcon} alt="" className="h-5 w-5" />
                    Assigned Deployment & Contract Status
                  </h2>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${deployment?.status === 'Regular' ? 'bg-blue-50 text-blue-700' : 'bg-teal-50 text-teal-700'}`}>
                    {deployment?.status || 'Trainee'} Deployment
                  </span>
                </div>
                {deployment ? (
                  <div className="grid gap-4 sm:grid-cols-3 text-sm">
                    <div>
                      <span className="text-xs text-[#525252] block">Client Factory</span>
                      <strong className="text-base">{deployment.company_name || 'Assigned Factory'}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#525252] block">Department / Position</span>
                      <strong>{deployment.department || 'General'} / {deployment.position || 'Worker'}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#525252] block">Contract Expiration Date</span>
                      <strong className="text-amber-600">{deployment.contract_end ? new Date(deployment.contract_end).toLocaleDateString() : 'No end date specified'}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#525252]">No active deployment record assigned yet. Contact HR Staff for placement details.</p>
                )}
              </section>

              {/* Government Identifiers Section */}
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <h2 className="text-base font-medium mb-4">Government Identifiers & Statutory Numbers</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-[#e2e8f0] p-4 bg-[#f9f9f9]">
                    <span className="text-xs text-[#525252] block">SSS Number</span>
                    <strong className="text-sm mt-1 block font-mono">{govIds?.sss_number || 'Not on file'}</strong>
                  </div>
                  <div className="rounded-lg border border-[#e2e8f0] p-4 bg-[#f9f9f9]">
                    <span className="text-xs text-[#525252] block">PhilHealth Number</span>
                    <strong className="text-sm mt-1 block font-mono">{govIds?.philhealth_number || 'Not on file'}</strong>
                  </div>
                  <div className="rounded-lg border border-[#e2e8f0] p-4 bg-[#f9f9f9]">
                    <span className="text-xs text-[#525252] block">Pag-IBIG Number</span>
                    <strong className="text-sm mt-1 block font-mono">{govIds?.pagibig_number || 'Not on file'}</strong>
                  </div>
                  <div className="rounded-lg border border-[#e2e8f0] p-4 bg-[#f9f9f9]">
                    <span className="text-xs text-[#525252] block">TIN Number</span>
                    <strong className="text-sm mt-1 block font-mono">{govIds?.tin_number || 'Not on file'}</strong>
                  </div>
                </div>
              </section>

              {/* Requirements Checklist */}
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-medium">Compliance Requirements Checklist</h2>
                  <span className="text-xs text-[#525252]">Showing all required government IDs, clearances, and documents</span>
                </div>

                {requirements.length === 0 ? (
                  <div className="py-12 text-center text-[#525252]">
                    <p className="text-sm">No compliance requirements assigned yet.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] text-xs text-[#525252] bg-[#f9f9f9]">
                          <th className="py-3 px-4 font-medium">Requirement Name</th>
                          <th className="py-3 px-4 font-medium">Category</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium">Issue Date</th>
                          <th className="py-3 px-4 font-medium">Expiration Date</th>
                          <th className="py-3 px-4 font-medium">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e2e8f0]">
                        {requirements.map((req) => (
                          <tr key={req.id} className="hover:bg-[#f8f8f8]">
                            <td className="py-3.5 px-4 font-medium text-[#0d0d0d]">{req.requirement_name}</td>
                            <td className="py-3.5 px-4 text-[#525252]">{req.category || 'General'}</td>
                            <td className="py-3.5 px-4"><StatusBadge status={req.status} /></td>
                            <td className="py-3.5 px-4 text-[#525252]">{req.issue_date ? new Date(req.issue_date).toLocaleDateString() : '—'}</td>
                            <td className="py-3.5 px-4 text-[#525252]">{req.expiration_date ? new Date(req.expiration_date).toLocaleDateString() : 'No expiry'}</td>
                            <td className="py-3.5 px-4 text-[#525252]">{req.remarks || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="mt-8 flex flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <h2 className="text-lg font-medium mb-4">Personal Information</h2>
                {data?.personal_information ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                    <div>
                      <span className="text-xs text-[#525252] block">Birth Date</span>
                      <strong>{data.personal_information.birth_date || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#525252] block">Gender</span>
                      <strong>{data.personal_information.gender || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#525252] block">Civil Status</span>
                      <strong>{data.personal_information.civil_status || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#525252] block">Contact Number</span>
                      <strong>{data.personal_information.contact_number || '—'}</strong>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-xs text-[#525252] block">Address</span>
                      <strong>{data.personal_information.address || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#525252] block">Emergency Contact</span>
                      <strong>{data.personal_information.emergency_contact || '—'} ({data.personal_information.emergency_contact_number || '—'})</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#525252]">No personal information record found.</p>
                )}
              </section>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="mt-8 flex flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <h2 className="text-lg font-medium mb-4">In-Dashboard Notifications</h2>
                {notifications.length === 0 ? (
                  <p className="text-sm text-[#525252]">No notifications found.</p>
                ) : (
                  <div className="divide-y divide-[#e2e8f0]">
                    {notifications.map((n) => (
                      <div key={n.id} className="py-4 flex items-start justify-between gap-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <strong className="text-sm font-medium">{n.title}</strong>
                            {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#f54a00]" />}
                          </div>
                          <p className="text-xs text-[#525252]">{n.message}</p>
                          <span className="text-[10px] text-gray-400">{new Date(n.created_at).toLocaleString()}</span>
                        </div>
                        {!n.is_read && (
                          <button
                            type="button"
                            onClick={() => markRead.mutate(n.id)}
                            className="text-xs text-[#f54a00] font-medium hover:underline shrink-0"
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
