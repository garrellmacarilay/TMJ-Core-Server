import { useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import OwnerNotificationsModal from '@/modules/analytics/components/OwnerNotificationsModal'
import { useMyNotifications } from '@/modules/notifications/notifications.api'
import NavIcon from '@/shared/components/NavIcon'

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]'

interface NotificationBellProps {
  /** `sidebar`: a row in the desktop sidebar. `topbar`: an icon button in the mobile top bar. */
  variant: 'sidebar' | 'topbar'
  /** Sidebar only: the sidebar is collapsed to icons. */
  collapsed?: boolean
}

/**
 * The notification bell, rendered once by the shared navigation (AppSidebar), so every page of every role
 * that shows notifications has it in the same place. It lists only the signed-in user's own notifications:
 * the server filters by the caller, and the database allows no one to read another person's rows.
 */
export default function NotificationBell({ variant, collapsed = false }: NotificationBellProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { data } = useMyNotifications(true)
  const unread = data?.unread_count ?? 0
  const badge = unread > 99 ? '99+' : String(unread)
  const label = `View notifications${unread > 0 ? `, ${unread} unread` : ''}`

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'owner-notifications-modal' : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'relative flex shrink-0 items-center text-black transition-colors hover:bg-[#f8f8f8]',
          FOCUS_RING,
          variant === 'sidebar'
            ? 'h-11 w-full gap-3 overflow-hidden rounded-lg p-3 text-left text-sm font-medium'
            : 'ml-auto size-11 justify-center rounded-lg',
          open && 'bg-[#f8f8f8]',
        )}
      >
        <NavIcon name="bell" className={cn('h-5 w-5', variant === 'sidebar' && 'text-[#525252]')} />
        {variant === 'sidebar' && !collapsed && <span className="min-w-0 flex-1 whitespace-nowrap">Notifications</span>}
        {unread > 0 && (
          variant === 'sidebar' && !collapsed ? (
            <span aria-hidden="true" className="flex min-w-[20px] items-center justify-center rounded-[10px] bg-[#e7000b] px-[7px] py-0.5 text-[11px] font-medium text-white">{badge}</span>
          ) : (
            <span aria-hidden="true" className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-white bg-[#e7000b]" />
          )
        )}
      </button>
      {open && (
        <OwnerNotificationsModal
          anchorRef={trigger}
          placement={variant === 'sidebar' ? 'right' : 'below'}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
