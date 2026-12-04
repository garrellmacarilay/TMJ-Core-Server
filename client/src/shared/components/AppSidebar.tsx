import type { User } from '@supabase/supabase-js'
import { cn } from '@/lib/utils'
import { usePendingApplicationCount } from '@/modules/applicants/hooks/useApplicationReview'
import ProfileMenu from '@/shared/components/ProfileMenu'
import NavIcon from '@/shared/components/NavIcon'
import {
  ROLE_LABEL,
  ROLE_NAVIGATION,
  ROLE_NAV_ARIA_LABEL,
  sidebarDisplayName,
  type PortalRole,
} from '@/shared/navigation/navigation'
import { useSidebarCollapsed } from '@/shared/navigation/useSidebarCollapsed'

const LOGO = '/images/owner-portal/logo.png'
const DEFAULT_AVATAR = '/images/owner-portal/profile.png'

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]'

export interface AppSidebarProps {
  role: PortalRole
  /** Label of the navigation item to mark active, or null on pages that belong to none (My Account). */
  activePage: string | null
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
  /** Overrides the name derived from the account (used where a page already loaded the worker's profile). */
  displayName?: string
  /** Overrides the role line under the name. */
  roleLabel?: string
}

/**
 * The one sidebar every portal page uses. It is pinned to the viewport (`sticky`, full height) so the
 * profile menu stays at the bottom-left of the screen however far the page scrolls; only the navigation
 * list scrolls, and only when it has to. Items come from ROLE_NAVIGATION, so each role sees the same
 * entries, icons, spacing and active state on every page.
 */
export default function AppSidebar({ role, activePage, user, onLogout, onNavigate, displayName, roleLabel }: AppSidebarProps) {
  const [collapsed, toggleCollapsed] = useSidebarCollapsed()
  const name = displayName ?? sidebarDisplayName(user, role)
  const { data: pendingCount, isLoading: pendingLoading, isError: pendingError } = usePendingApplicationCount(role === 'HR Staff')

  return (
    <aside
      id="app-sidebar"
      data-collapsed={collapsed}
      className={cn(
        'sticky top-0 z-10 flex h-dvh shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200 print:hidden',
        collapsed ? 'w-20' : 'w-[240px]',
      )}
    >
      <div className="flex h-12 w-full shrink-0 items-center gap-2.5 overflow-hidden pb-3 pl-3">
        <img src={LOGO} alt="TMJ Manpower" width="36" height="36" className="h-9 w-9 shrink-0 object-contain" />
        {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
      </div>

      <nav aria-label={ROLE_NAV_ARIA_LABEL[role]} className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {ROLE_NAVIGATION[role].map(({ label, icon }) => {
          const active = activePage === label
          const showBadge = role === 'HR Staff' && label === 'Applicants' && !collapsed
          return (
            <button
              key={label}
              type="button"
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(label)}
              className={cn(
                'flex h-11 w-full shrink-0 items-center gap-3 overflow-hidden rounded-lg p-3 text-left text-sm font-medium transition-colors',
                FOCUS_RING,
                active ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]',
              )}
            >
              <NavIcon name={icon} className={cn('h-5 w-5', active ? 'text-[#f54a00]' : 'text-[#525252]')} />
              {!collapsed && <span className="min-w-0 flex-1 whitespace-nowrap">{label}</span>}
              {showBadge && (
                <span
                  aria-label={pendingLoading ? 'Loading pending applications' : pendingError ? 'Application count unavailable' : `${pendingCount ?? 0} pending applications`}
                  className="flex min-w-[20px] items-center justify-center rounded-[10px] bg-[#e7000b] px-[7px] py-0.5 text-[11px] font-medium text-white"
                >
                  {pendingLoading ? '…' : pendingError ? '!' : pendingCount ?? 0}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <ProfileMenu
        user={user}
        onLogout={onLogout}
        onNavigate={onNavigate}
        displayName={name}
        className={cn('flex h-[52px] w-full shrink-0 items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]', FOCUS_RING)}
      >
        <img src={DEFAULT_AVATAR} alt="" width="32" height="32" className="h-8 w-8 shrink-0 rounded-full object-cover" />
        {!collapsed && (
          <span className="flex min-w-0 flex-col whitespace-nowrap">
            <strong className="truncate text-[13px] font-medium">{name}</strong>
            <span className="text-[11px] text-[#525252]">{roleLabel ?? ROLE_LABEL[role]}</span>
          </span>
        )}
      </ProfileMenu>

      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        aria-controls="app-sidebar"
        className={cn('absolute -right-[22px] top-8 flex size-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white text-[#525252] shadow-[0_2px_6px_rgba(0,0,0,0.12)]', FOCUS_RING)}
      >
        <NavIcon name="chevron" className={cn('h-3.5 w-3.5 transition-transform', collapsed && 'rotate-180')} />
      </button>
    </aside>
  )
}
