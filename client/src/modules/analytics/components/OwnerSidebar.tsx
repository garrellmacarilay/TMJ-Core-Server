import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import ProfileMenu from '@/shared/components/ProfileMenu'
import './OwnerPortal.css'

const ownerAssets = '/images/owner-portal'
const managerAssets = '/images/manager-dashboard'
const staffAssets = '/images/applicants-6583'

export type SidebarRole = 'Owner' | 'HR Manager' | 'HR Staff' | 'Employee'

/** Fixed, ordered primary navigation per role (master prompt §7). Child pages
 *  such as Contract Renewals keep their parent item active instead of adding one. */
const NAVIGATION: Record<SidebarRole, { label: string; icon: (active: boolean) => string }[]> = {
  Owner: [
    { label: 'Dashboard', icon: (active) => `${ownerAssets}/${active ? 'dashboard-active.svg' : 'dashboard-inactive.svg'}` },
    { label: 'Reports', icon: (active) => `${ownerAssets}/${active ? 'reports-active.svg' : 'reports-inactive.svg'}` },
  ],
  'HR Manager': [
    { label: 'Dashboard', icon: () => `${managerAssets}/dashboard.svg` },
    { label: 'Deployment Records', icon: () => `${managerAssets}/application-review.svg` },
    { label: 'User Accounts', icon: () => `${managerAssets}/accounts.svg` },
    { label: 'Reports', icon: () => `${managerAssets}/reports.svg` },
  ],
  'HR Staff': [
    { label: 'Dashboard', icon: () => `${staffAssets}/dashboard.svg` },
    { label: 'Records', icon: () => `${staffAssets}/records.svg` },
    { label: 'Applicants', icon: () => `${staffAssets}/applicants.svg` },
  ],
  Employee: [
    { label: 'Dashboard', icon: () => '/images/worker-portal/dashboard.svg' },
  ],
}

const ROLE_LABEL: Record<SidebarRole, string> = {
  Owner: 'Agency Owner',
  'HR Manager': 'HR Manager',
  'HR Staff': 'HR Staff',
  Employee: 'Deployed Worker',
}

interface OwnerSidebarProps {
  activePage: string | null
  onLogout: () => void
  onNavigate: (page: string) => void
  user: User
  /** Defaults to the Agency Owner's two-destination navigation (Figma 10:3218). */
  role?: SidebarRole
}

/** Role-aware sidebar shared by the Owner portal pages and the shared Contract
 *  Renewals / Reports pages. Navigation items never vary within a role. */
export default function OwnerSidebar({ activePage, onLogout, onNavigate, user, role = 'Owner' }: OwnerSidebarProps) {
  const [collapsed, setCollapsed] = useState(false)
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (user.user_metadata?.full_name || ROLE_LABEL[role])

  return (
    <aside
      className={`owner-sidebar ${collapsed ? 'owner-sidebar--collapsed' : ''}`}
    >
      <div className="owner-sidebar__brand">
        <img src={`${ownerAssets}/logo.png`} alt="TMJ Manpower" className="owner-sidebar__logo" />
        {!collapsed && <span className="owner-sidebar__brand-name">TMJ Manpower</span>}
      </div>

      <nav className="owner-sidebar__nav" aria-label={`${ROLE_LABEL[role]} navigation`}>
        {NAVIGATION[role].map(({ label, icon }) => {
          const active = activePage === label
          return (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(label)}
              className={`owner-sidebar__nav-button ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              aria-label={label /* labels are hidden when collapsed or narrow */}
            >
              <img src={icon(active)} alt="" className="owner-sidebar__nav-icon" />
              {!collapsed && <span className="whitespace-nowrap">{label}</span>}
            </button>
          )
        })}
      </nav>

      <div className="hidden flex-1 md:block" />
      <ProfileMenu
        user={user}
        onLogout={onLogout}
        onNavigate={(page) => onNavigate(page === 'My Account' ? 'Account' : page)}
        className="owner-sidebar__profile"
      >
        <img src={`${ownerAssets}/profile.png`} alt="" className="owner-sidebar__profile-image" />
        {!collapsed && (
          <span className="owner-sidebar__profile-copy">
            <strong>{displayName}</strong>
            <span>{ROLE_LABEL[role]}</span>
          </span>
        )}
      </ProfileMenu>
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="owner-sidebar__collapse"
      >
        <img src={`${ownerAssets}/sidebar-collapse.svg`} alt="" className={`owner-sidebar__collapse-icon ${collapsed ? 'is-collapsed' : ''}`} />
      </button>
    </aside>
  )
}
