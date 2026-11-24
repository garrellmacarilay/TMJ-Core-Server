import { useState } from 'react'
import type { User } from '@supabase/supabase-js'

const assetRoot = '/images/owner-portal'

type OwnerPage = 'Dashboard' | 'Reports'

interface OwnerSidebarProps {
  activePage: OwnerPage
  onLogout: () => void
  onNavigate: (page: OwnerPage) => void
  user: User
}

/** The Figma-defined, two-destination navigation reserved for Agency Owners. */
export default function OwnerSidebar({ activePage, onLogout, onNavigate, user }: OwnerSidebarProps) {
  const [collapsed, setCollapsed] = useState(false)
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (user.user_metadata?.full_name || 'Agency Owner')

  return (
    <aside
      className={`${collapsed ? 'md:w-20' : 'md:w-[240px]'} relative flex shrink-0 flex-col gap-2 border-b border-[#e2e8f0] bg-white px-4 py-3 transition-[width] duration-200 md:min-h-dvh md:gap-2 md:border-b-0 md:border-r md:py-6`}
    >
      <div className="flex h-12 items-center gap-2.5 overflow-hidden pb-2 pl-1 md:pb-3 md:pl-3">
        <img src={`${assetRoot}/logo.png`} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
        {!collapsed && <span className="whitespace-nowrap text-sm font-medium text-[#0d0d0d]">TMJ Manpower</span>}
      </div>

      <nav className="flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0" aria-label="Agency Owner navigation">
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
              className={`flex h-11 shrink-0 items-center gap-3 overflow-hidden rounded-lg p-3 text-left text-sm font-medium transition-colors md:w-full ${active ? 'bg-[#feefe9] text-[#f54a00]' : 'text-[#0d0d0d] hover:bg-[#f8f8f8]'}`}
              aria-current={active ? 'page' : undefined}
            >
              <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
              {!collapsed && <span className="whitespace-nowrap">{label}</span>}
            </button>
          )
        })}
      </nav>

      <div className="hidden flex-1 md:block" />
      <button
        type="button"
        onClick={onLogout}
        aria-label="Sign out"
        className="hidden h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8] md:flex"
      >
        <img src={`${assetRoot}/profile.png`} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
        {!collapsed && (
          <span className="flex min-w-0 flex-col whitespace-nowrap">
            <strong className="truncate text-[13px] font-medium text-[#0d0d0d]">{displayName}</strong>
            <span className="text-[11px] text-[#525252]">Agency Owner</span>
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute right-[-16px] top-8 hidden h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)] md:flex"
      >
        <img src={`${assetRoot}/sidebar-collapse.svg`} alt="" className={`h-3.5 w-3.5 object-contain transition-transform ${collapsed ? 'rotate-180' : ''}`} />
      </button>
    </aside>
  )
}
