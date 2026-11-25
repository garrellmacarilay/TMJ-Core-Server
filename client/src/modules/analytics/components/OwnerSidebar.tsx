import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import OwnerProfileMenu from './OwnerProfileMenu'
import './OwnerPortal.css'

const assetRoot = '/images/owner-portal'

type OwnerPage = 'Account' | 'Dashboard' | 'Reports'

interface OwnerSidebarProps {
  activePage: OwnerPage | null
  onLogout: () => void
  onNavigate: (page: OwnerPage) => void
  user: User
}

/** The Figma-defined, two-destination navigation reserved for Agency Owners. */
export default function OwnerSidebar({ activePage, onLogout, onNavigate, user }: OwnerSidebarProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (user.user_metadata?.full_name || 'Agency Owner')

  return (
    <aside
      className={`owner-sidebar ${collapsed ? 'owner-sidebar--collapsed' : ''}`}
    >
      <div className="owner-sidebar__brand">
        <img src={`${assetRoot}/logo.png`} alt="TMJ Manpower" className="owner-sidebar__logo" />
        {!collapsed && <span className="owner-sidebar__brand-name">TMJ Manpower</span>}
      </div>

      <nav className="owner-sidebar__nav" aria-label="Agency Owner navigation">
        {(['Dashboard', 'Reports'] as const).map((label) => {
          const active = activePage === label
          const icon = label === 'Dashboard'
            ? `${assetRoot}/${active ? 'dashboard-active.svg' : 'dashboard-inactive.svg'}`
            : `${assetRoot}/${active ? 'reports-active.svg' : 'reports-inactive.svg'}`

          return (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(label)}
              className={`owner-sidebar__nav-button ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <img src={icon} alt="" className="owner-sidebar__nav-icon" />
              {!collapsed && <span className="whitespace-nowrap">{label}</span>}
            </button>
          )
        })}
      </nav>

      <div className="hidden flex-1 md:block" />
      <button
        type="button"
        onClick={() => setProfileOpen((open) => !open)}
        aria-label={profileOpen ? 'Close profile menu' : 'Open profile menu'}
        aria-haspopup="dialog"
        aria-expanded={profileOpen}
        aria-controls="owner-profile-menu"
        className="owner-sidebar__profile"
      >
        <img src={`${assetRoot}/profile.png`} alt="" className="owner-sidebar__profile-image" />
        {!collapsed && (
          <span className="owner-sidebar__profile-copy">
            <strong>{displayName}</strong>
            <span>Agency Owner</span>
          </span>
        )}
      </button>
      {profileOpen && (
        <OwnerProfileMenu
          user={user}
          onAccount={() => onNavigate('Account')}
          onClose={() => setProfileOpen(false)}
          onLogout={onLogout}
        />
      )}
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="owner-sidebar__collapse"
      >
        <img src={`${assetRoot}/sidebar-collapse.svg`} alt="" className={`owner-sidebar__collapse-icon ${collapsed ? 'is-collapsed' : ''}`} />
      </button>
    </aside>
  )
}
