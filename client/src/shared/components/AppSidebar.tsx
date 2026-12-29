import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { cn } from '@/lib/utils'
import { usePendingApplicationCount } from '@/modules/applicants/hooks/useApplicationReview'
import { usePendingFactoryDeletionCount } from '@/modules/employees/hooks/useHrRecords'
import { useAvatarUrl } from '@/modules/auth/hooks/useAvatar'
import NotificationBell from '@/shared/components/NotificationBell'
import ProfileMenu from '@/shared/components/ProfileMenu'
import NavIcon from '@/shared/components/NavIcon'
import UserAvatar from '@/shared/components/UserAvatar'
import {
  ROLE_LABEL,
  ROLE_NAVIGATION,
  ROLE_NAV_ARIA_LABEL,
  sidebarDisplayName,
  type PortalRole,
} from '@/shared/navigation/navigation'
import { useSidebarCollapsed } from '@/shared/navigation/useSidebarCollapsed'

const LOGO = '/images/owner-portal/logo.webp'
const DEFAULT_AVATAR = '/images/owner-portal/profile.png'
/** Desktop sidebar from this width up; below it the navigation lives in a top bar + drawer. */
const DESKTOP_QUERY = '(min-width: 1024px)'

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]'
const FOCUSABLE = 'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'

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
 * The one navigation every portal page uses.
 *
 * Desktop (>= 1024 px): a sidebar pinned to the viewport (`sticky`, full height) so the profile menu stays
 * at the bottom-left of the screen however far the page scrolls; only the navigation list scrolls, and only
 * when it has to.
 *
 * Mobile and tablet (< 1024 px): a slim top bar with a hamburger button opens the same navigation, profile
 * menu and pending-work badge in a drawer. Choosing a page, pressing Escape, tapping outside or
 * resizing up to desktop closes it. The page root must be a column on small screens (`max-lg:flex-col`).
 *
 * Items come from ROLE_NAVIGATION, so each role sees the same entries, icons, spacing and active state on
 * every page and at every size.
 */
export default function AppSidebar({ role, activePage, user, onLogout, onNavigate, displayName, roleLabel }: AppSidebarProps) {
  const [collapsed, toggleCollapsed] = useSidebarCollapsed()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const hamburger = useRef<HTMLButtonElement>(null)
  const drawer = useRef<HTMLDivElement>(null)
  const name = displayName ?? sidebarDisplayName(user, role)
  const applications = usePendingApplicationCount(role === 'HR Staff')
  const factoryDeletions = usePendingFactoryDeletionCount(role === 'HR Manager')
  // The one navigation item per role that shows how much work is waiting.
  const badge = role === 'HR Staff'
    ? { page: 'Applicants', noun: 'pending applications', unavailable: 'Application count unavailable', query: applications }
    : role === 'HR Manager'
      ? { page: 'Factories', noun: 'pending factory deletions', unavailable: 'Factory deletion count unavailable', query: factoryDeletions }
      : null
  // The user's own profile photo (default avatar when none); shared with the profile menu and My Account.
  const { data: avatarUrl } = useAvatarUrl(user.id)

  const closeDrawer = useCallback((restoreFocus = true) => {
    setDrawerOpen(false)
    if (restoreFocus) hamburger.current?.focus()
  }, [])

  useEffect(() => {
    if (!drawerOpen) return
    const panel = drawer.current
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      const notifications = panel?.querySelector('#owner-notifications-modal')
      if (event.key === 'Escape') {
        if (notifications) return
        // A profile popover (rendered in a portal) handles its own Escape first.
        if (document.querySelector('[role="menu"][aria-label="Profile"]')) return
        event.preventDefault()
        closeDrawer()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = [...(notifications ?? panel).querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === notifications)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const onResize = () => { if (desktop.matches) closeDrawer(false) }

    document.addEventListener('keydown', onKeyDown)
    desktop.addEventListener('change', onResize)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      desktop.removeEventListener('change', onResize)
      document.body.style.overflow = previousOverflow
    }
  }, [drawerOpen, closeDrawer])

  const navItems = (isCollapsed: boolean, afterSelect?: () => void): ReactNode =>
    ROLE_NAVIGATION[role].map(({ label, icon }) => {
      const active = activePage === label
      return (
        <button
          key={label}
          type="button"
          aria-label={label}
          aria-current={active ? 'page' : undefined}
          onClick={() => {
            onNavigate(label)
            afterSelect?.()
          }}
          className={cn(
            'flex h-11 w-full shrink-0 items-center gap-3 overflow-hidden rounded-lg p-3 text-left text-sm font-medium transition-colors',
            FOCUS_RING,
            active ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]',
          )}
        >
          <NavIcon name={icon} className={cn('h-5 w-5', active ? 'text-[#f54a00]' : 'text-[#525252]')} />
          {!isCollapsed && <span className="min-w-0 flex-1 whitespace-nowrap">{label}</span>}
          {badge?.page === label && !isCollapsed && (
            <span
              aria-label={badge.query.isLoading ? `Loading ${badge.noun}` : badge.query.isError ? badge.unavailable : `${badge.query.data ?? 0} ${badge.noun}`}
              className="flex min-w-[20px] items-center justify-center rounded-[10px] bg-[#e7000b] px-[7px] py-0.5 text-[11px] font-medium text-white"
            >
              {badge.query.isLoading ? '…' : badge.query.isError ? '!' : badge.query.data ?? 0}
            </span>
          )}
        </button>
      )
    })

  const profile = (isCollapsed: boolean, afterAction?: () => void): ReactNode => (
    <ProfileMenu
      user={user}
      onLogout={() => {
        afterAction?.()
        onLogout()
      }}
      onNavigate={(page) => {
        afterAction?.()
        onNavigate(page)
      }}
      displayName={name}
      avatarUrl={avatarUrl ?? undefined}
      className={cn('flex h-[52px] w-full shrink-0 items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]', FOCUS_RING)}
    >
      <UserAvatar src={avatarUrl} fallback={DEFAULT_AVATAR} size={32} className="h-8 w-8 shrink-0 rounded-full object-cover" />
      {!isCollapsed && (
        <span className="flex min-w-0 flex-col whitespace-nowrap">
          <strong className="truncate text-[13px] font-medium">{name}</strong>
          <span className="text-[11px] text-[#525252]">{roleLabel ?? ROLE_LABEL[role]}</span>
        </span>
      )}
    </ProfileMenu>
  )

  return (
    <>
      {/* Mobile / tablet top bar */}
      <header id="app-topbar" className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-[#e2e8f0] bg-white px-3 print:hidden lg:hidden">
        <button
          ref={hamburger}
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          aria-controls="app-sidebar-drawer"
          onClick={() => setDrawerOpen(true)}
          className={cn('flex size-11 items-center justify-center rounded-lg text-[#0d0d0d] hover:bg-[#f8f8f8]', FOCUS_RING)}
        >
          <NavIcon name="menu" className="h-6 w-6" />
        </button>
        <img src={LOGO} alt="" width="32" height="32" className="h-8 w-8 shrink-0 object-contain" />
        <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden">
          <div aria-hidden="true" onClick={() => closeDrawer()} className="absolute inset-0 bg-black/40" />
          <div
            ref={drawer}
            id="app-sidebar-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="animate-drawer-in absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col gap-2 bg-white px-4 py-4 shadow-xl"
          >
            <div className="flex h-12 w-full shrink-0 items-center justify-between gap-2.5 pb-1 pl-1">
              <span className="flex min-w-0 items-center gap-2.5">
                <img src={LOGO} alt="" width="36" height="36" className="h-9 w-9 shrink-0 object-contain" />
                <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => closeDrawer()}
                className={cn('flex size-11 shrink-0 items-center justify-center rounded-lg text-[#525252] hover:bg-[#f8f8f8]', FOCUS_RING)}
              >
                <NavIcon name="close" className="h-5 w-5" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
              <nav aria-label={ROLE_NAV_ARIA_LABEL[role]} className="flex shrink-0 flex-col gap-1">
                {navItems(false, () => closeDrawer(false))}
              </nav>
              <NotificationBell variant="sidebar" />
            </div>
            {profile(false, () => closeDrawer(false))}
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        id="app-sidebar"
        data-collapsed={collapsed}
        className={cn(
          'sticky top-0 z-10 hidden h-dvh shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200 print:hidden lg:flex',
          collapsed ? 'w-20' : 'w-[240px]',
        )}
      >
        <div className="flex h-12 w-full shrink-0 items-center gap-2.5 overflow-hidden pb-3 pl-3">
          <img src={LOGO} alt="TMJ Manpower" width="36" height="36" className="h-9 w-9 shrink-0 object-contain" />
          {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          <nav aria-label={ROLE_NAV_ARIA_LABEL[role]} className="flex shrink-0 flex-col gap-1">
            {navItems(collapsed)}
          </nav>
          <NotificationBell variant="sidebar" collapsed={collapsed} />
        </div>

        {profile(collapsed)}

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
    </>
  )
}
