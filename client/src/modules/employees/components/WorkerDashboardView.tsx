import { useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useWorkerDashboard, useMarkNotificationRead } from '../hooks/useWorkerDashboard'
import type { EmployeeRequirement } from '../types'
import OwnerNotificationsModal, { type NotificationItem } from '@/modules/analytics/components/OwnerNotificationsModal'
import Modal from '@/shared/components/Modal'
import ProfileMenu from '@/shared/components/ProfileMenu'
import './WorkerDashboardView.css'

const assetRoot = '/images/worker-portal'
const otherRequirementPattern = /(medical|drug|birth)/i
const documentCategories = [
  ['Personal Information', 'Identity'],
  ['Educational Requirements', 'Education'],
  ['Government Requirements', 'Government'],
  ['Legal Requirements', 'Clearance'],
  ['Other Requirements', 'Other'],
] as const

interface WorkerDashboardViewProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

/** Deployed Worker self-service presentation reconstructed from Figma 10:2354. */
export default function WorkerDashboardView({ user, onLogout, onNavigate }: WorkerDashboardViewProps) {
  const { data, isLoading, error } = useWorkerDashboard()
  const markRead = useMarkNotificationRead()
  const [collapsed, setCollapsed] = useState(false)
  const [activePanel, setActivePanel] = useState<'dashboard' | 'contract' | 'profile'>('dashboard')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsTrigger = useRef<HTMLButtonElement>(null)
  const [selectedRequirement, setSelectedRequirement] = useState<EmployeeRequirement | null>(null)
  const [reuploadRequirement, setReuploadRequirement] = useState<EmployeeRequirement | null>(null)

  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (data?.profile ? `${data.profile.first_name} ${data.profile.last_name}` : (user.user_metadata?.full_name || 'Deployed Worker'))
  const firstName = displayName.split(' ')[0]

  if (isLoading) {
    return (
      <main className="worker-portal-state" aria-busy="true">
        <span className="worker-portal-state__spinner" aria-hidden="true" />
        <p>Loading your worker portal…</p>
      </main>
    )
  }

  if (error) {
    return (
      <main className="worker-portal-state">
        <section className="worker-portal-state__error" role="alert">
          <h1>Failed to load portal</h1>
          <p>{error.message || 'Unable to retrieve your records.'}</p>
          <button type="button" onClick={onLogout}>Sign out</button>
        </section>
      </main>
    )
  }

  const employee = data?.employee
  const deployment = data?.deployment
  const requirements = data?.requirements ?? []
  const notifications = data?.notifications ?? []
  const completedCount = requirements.filter((requirement) => requirement.status === 'Verified').length
  const missingCount = requirements.length - completedCount
  const unreadCount = notifications.filter((notification) => !notification.is_read).length
  const notificationItems: NotificationItem[] = notifications.map((notification, index) => {
    const type = notification.type.toLowerCase()
    const createdAt = new Date(notification.created_at)
    return {
      avatar: ['avatar-approved.png', 'avatar-rejected.png', 'avatar-expiring.png', 'avatar-renewal.png'][index % 4],
      category: type.includes('dispatch') ? 'Dispatch' : type.includes('document') || type.includes('requirement') ? 'Documents' : 'Compliance',
      detail: notification.message || undefined,
      highlight: !notification.is_read,
      id: notification.id,
      message: notification.title,
      relativeTime: createdAt.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      timestamp: createdAt.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
      unread: !notification.is_read,
    }
  })
  const contractEnd = deployment?.contract_end ? new Date(deployment.contract_end) : null
  const contractDays = contractEnd && !Number.isNaN(contractEnd.getTime())
    ? Math.max(0, Math.ceil((contractEnd.getTime() - Date.now()) / 86_400_000))
    : null
  const documentGroups = documentCategories.map(([label, category]) => {
    const items = requirements.filter((requirement) => category === 'Other'
      ? otherRequirementPattern.test(requirement.requirement_name)
      : requirement.category === category && !otherRequirementPattern.test(requirement.requirement_name))
    const verified = items.filter((requirement) => requirement.status === 'Verified').length
    return { label, total: items.length, verified }
  })
  const stats = [
    {
      detail: `${missingCount} ${missingCount === 1 ? 'requirement' : 'requirements'} pending`,
      icon: 'compliance.svg',
      label: 'Compliance Complete',
      value: `${completedCount}/${requirements.length}`,
    },
    {
      detail: missingCount > 0 ? 'Action needed' : 'No action needed',
      icon: 'missing.svg',
      label: 'Missing Documents',
      value: String(missingCount),
    },
    {
      detail: contractDays === null ? 'No active contract end date' : contractDays === 0 ? 'Contract has ended' : contractDays <= 60 ? 'Renewal window opens soon' : 'Contract is active',
      icon: 'contract-end.svg',
      label: 'Contract Ends In',
      value: contractDays === null ? '—' : `${contractDays} days`,
    },
  ]

  return (
    <div className="worker-portal">
      <aside className={`worker-portal__sidebar ${collapsed ? 'is-collapsed' : ''}`}>
        <div className="worker-portal__brand">
          <img src={`${assetRoot}/logo.png`} alt="TMJ Manpower" />
          {!collapsed && <span>TMJ Manpower</span>}
        </div>

        <nav className="worker-portal__nav" aria-label="Worker navigation">
          <button type="button" aria-current="page" onClick={() => setActivePanel('dashboard')}>
            <img src={`${assetRoot}/dashboard.svg`} alt="" />
            {!collapsed && <span>Dashboard</span>}
          </button>
        </nav>

        <div className="worker-portal__sidebar-spacer" />

        <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} displayName={displayName} className="worker-portal__profile-trigger">
          <img src={`${assetRoot}/profile.png`} alt="" />
          {!collapsed && (
            <span>
              <strong>{displayName}</strong>
              <small>{employee?.employment_status || 'Deployed'} Employee</small>
            </span>
          )}
          {!collapsed && <img src={`${assetRoot}/menu-chevron.svg`} alt="" />}
        </ProfileMenu>

        <button
          type="button"
          className="worker-portal__collapse"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setCollapsed((value) => !value)}
        >
          <img src={`${assetRoot}/collapse.svg`} alt="" className={collapsed ? 'is-collapsed' : ''} />
        </button>
      </aside>

      <main className="worker-portal__main">
        <header className="worker-portal__header">
          <div>
            <h1>Welcome back, {firstName}</h1>
            <p>Here's an overview of your deployment and compliance status</p>
          </div>
          <div className="worker-portal__header-actions">
            <span className="worker-portal__employment-status">
              <img src={`${assetRoot}/status.svg`} alt="" />
              {employee?.employment_status || deployment?.status || 'Pending'}
            </span>
            <button type="button" className="worker-portal__contract-button" aria-pressed={activePanel === 'contract'} onClick={() => setActivePanel('contract')}>
              <img src={`${assetRoot}/contract.svg`} alt="" />
              Contract
            </button>
            <button ref={notificationsTrigger} type="button" className="worker-portal__notification-button" aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`} aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'owner-notifications-modal' : undefined} onClick={() => setNotificationsOpen((open) => !open)}>
              <img src={`${assetRoot}/bell.svg`} alt="" />
              {unreadCount > 0 && <span aria-hidden="true" />}
            </button>
          </div>
        </header>

        {(activePanel === 'dashboard' || activePanel === 'contract') && (
          <>
            <section className="worker-portal__stats" aria-label="Worker summary">
              {stats.map((stat) => (
                <article key={stat.label}>
                  <div><h2>{stat.label}</h2><img src={`${assetRoot}/${stat.icon}`} alt="" /></div>
                  <strong>{stat.value}</strong>
                  <p>{stat.detail}</p>
                </article>
              ))}
            </section>

            <section className="worker-portal__card" aria-labelledby="worker-compliance-heading">
              <h2 id="worker-compliance-heading">Compliance Requirements</h2>
              {requirements.length === 0 ? (
                <p className="worker-portal__empty">No compliance requirements are assigned yet.</p>
              ) : (
                <div className="worker-portal__table-scroll">
                  <table>
                    <thead><tr><th scope="col">Requirement</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                    <tbody>
                      {requirements.map((requirement) => {
                        const done = requirement.status === 'Verified'
                        const failed = requirement.status === 'Rejected' || requirement.status === 'Expired'
                        const expiration = requirement.expiration_date ? new Date(requirement.expiration_date) : null
                        const daysUntilExpiration = expiration && !Number.isNaN(expiration.getTime()) ? Math.ceil((expiration.getTime() - Date.now()) / 86_400_000) : null
                        const note = requirement.status === 'Rejected'
                          ? (requirement.remarks || 'Re-upload required')
                          : requirement.status === 'Expired'
                            ? 'Document has expired'
                            : daysUntilExpiration !== null && daysUntilExpiration >= 0 && daysUntilExpiration <= 30
                              ? `Expires in ${daysUntilExpiration} days`
                              : null
                        return (
                          <tr key={requirement.id}>
                            <th scope="row"><span>{requirement.requirement_name}</span>{note && <small>{note}</small>}</th>
                            <td><span className={`worker-portal__status-pill ${done ? 'is-done' : failed ? 'is-failed' : 'is-pending'}`}><img src={`${assetRoot}/${done ? 'done.svg' : failed ? 'failed.svg' : 'partial.svg'}`} alt="" />{done ? 'Done' : failed ? 'Failed' : requirement.status}</span></td>
                            <td><button type="button" className="worker-portal__view-button" onClick={() => setSelectedRequirement(requirement)}>View</button></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="worker-portal__card" aria-labelledby="worker-documents-heading">
              <h2 id="worker-documents-heading">My Documents</h2>
              <div className="worker-portal__table-scroll">
                <table>
                  <thead><tr><th scope="col">Document Category</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                  <tbody>
                    {documentGroups.map((group) => {
                      const complete = group.total > 0 && group.verified === group.total
                      return (
                        <tr key={group.label}>
                          <th scope="row">{group.label}</th>
                          <td><span className={`worker-portal__document-pill ${complete ? 'is-complete' : 'is-partial'}`}><img src={`${assetRoot}/${complete ? 'complete.svg' : 'partial.svg'}`} alt="" />{group.total === 0 ? 'Not assigned' : complete ? 'Complete' : `${group.verified} of ${group.total}`}</span></td>
                          <td><button type="button" className="worker-portal__view-button" disabled title="Document-category preview is not available from the current worker API">View</button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <Modal open={activePanel === 'contract'} onClose={() => setActivePanel('dashboard')} title="Contract History" description="Your current deployment and contract details." className="max-w-[680px] rounded-[16px]">
          <section className="worker-portal__detail-panel" aria-label="Contract and deployment history">
            {deployment ? (
              <dl>
                <div><dt>Client factory</dt><dd>{deployment.company_name || 'Assigned factory'}</dd></div>
                <div><dt>Department / position</dt><dd>{deployment.department || 'General'} / {deployment.position || 'Worker'}</dd></div>
                <div><dt>Contract start</dt><dd>{deployment.contract_start ? new Date(deployment.contract_start).toLocaleDateString() : 'Not specified'}</dd></div>
                <div><dt>Contract end</dt><dd>{deployment.contract_end ? new Date(deployment.contract_end).toLocaleDateString() : 'Not specified'}</dd></div>
              </dl>
            ) : <p className="worker-portal__empty">No active deployment record is assigned yet.</p>}
          </section>
        </Modal>

        {activePanel === 'profile' && (
          <section className="worker-portal__card worker-portal__detail-panel" aria-labelledby="worker-profile-heading">
            <div className="worker-portal__panel-heading"><h2 id="worker-profile-heading">My Profile</h2><button type="button" onClick={() => setActivePanel('dashboard')}>Back to dashboard</button></div>
            {data?.personal_information ? (
              <dl>
                <div><dt>Employee number</dt><dd>{employee?.employee_no || 'Pending assignment'}</dd></div>
                <div><dt>Contact number</dt><dd>{data.personal_information.contact_number || 'Not provided'}</dd></div>
                <div><dt>Birth date</dt><dd>{data.personal_information.birth_date || 'Not provided'}</dd></div>
                <div><dt>Address</dt><dd>{data.personal_information.address || 'Not provided'}</dd></div>
                <div><dt>Emergency contact</dt><dd>{data.personal_information.emergency_contact || 'Not provided'}</dd></div>
                <div><dt>Emergency number</dt><dd>{data.personal_information.emergency_contact_number || 'Not provided'}</dd></div>
              </dl>
            ) : <p className="worker-portal__empty">No personal information record was found.</p>}
          </section>
        )}

        {notificationsOpen && (
          <OwnerNotificationsModal
            anchorRef={notificationsTrigger}
            items={notificationItems}
            onClose={() => setNotificationsOpen(false)}
            onMarkRead={(id) => markRead.mutate(id)}
          />
        )}

        <Modal open={selectedRequirement !== null} onClose={() => setSelectedRequirement(null)} title={selectedRequirement?.requirement_name || 'Document'} description="Current requirement details from your worker record." className="max-w-[560px] rounded-[16px]">
          {selectedRequirement && (
            <section className="worker-portal__detail-panel" aria-label="Document details">
              <dl>
                <div><dt>Status</dt><dd>{selectedRequirement.status}</dd></div>
                <div><dt>Category</dt><dd>{selectedRequirement.category || 'Not categorized'}</dd></div>
                <div><dt>Issue date</dt><dd>{selectedRequirement.issue_date ? new Date(selectedRequirement.issue_date).toLocaleDateString() : 'Not provided'}</dd></div>
                <div><dt>Expiration date</dt><dd>{selectedRequirement.expiration_date ? new Date(selectedRequirement.expiration_date).toLocaleDateString() : 'Not provided'}</dd></div>
                <div><dt>Remarks</dt><dd>{selectedRequirement.remarks || 'No remarks'}</dd></div>
              </dl>
              {(selectedRequirement.status === 'Rejected' || selectedRequirement.status === 'Expired') && (
                <button type="button" className="worker-portal__view-button" onClick={() => { setReuploadRequirement(selectedRequirement); setSelectedRequirement(null) }}>
                  Re-upload Document
                </button>
              )}
            </section>
          )}
        </Modal>

        <Modal open={reuploadRequirement !== null} onClose={() => setReuploadRequirement(null)} title="Re-upload Document" description={reuploadRequirement?.requirement_name} className="max-w-[560px] rounded-[16px]">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-[#525252]">Document re-upload is not available yet because the Worker API does not currently provide an approved upload endpoint.</p>
            <label className="flex flex-col gap-2 text-sm font-medium text-[#0d0d0d]">
              Select replacement file
              <input type="file" disabled accept=".pdf,.jpg,.jpeg,.png" className="rounded-lg border border-[#e2e8f0] p-3 text-sm disabled:cursor-not-allowed disabled:bg-[#f8f8f8]" />
            </label>
            <button type="button" onClick={() => setReuploadRequirement(null)} className="worker-portal__view-button self-end">Close</button>
          </div>
        </Modal>
      </main>
    </div>
  )
}
