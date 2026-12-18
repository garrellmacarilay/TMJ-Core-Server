import { useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import OwnerNotificationsModal from '@/modules/analytics/components/OwnerNotificationsModal'
import { useMyNotifications } from '@/modules/notifications/notifications.api'
import NavIcon from '@/shared/components/NavIcon'

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]'

interface NotificationBellProps {
  variant: 'sidebar' | 'topbar'
  collapsed?: boolean
}

/** Shared trigger for the signed-in user's notifications. */
export default function NotificationBell({ variant, collapsed = false }: NotificationBellProps) {
  const sidebar = variant === 'sidebar'
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { data } = useMyNotifications(true)
  const unread = data?.unread_count ?? 0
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
          'flex h-11 shrink-0 items-center rounded-lg text-sm font-medium text-black transition-colors hover:bg-[#f8f8f8]',
          FOCUS_RING,
          sidebar ? 'w-full gap-3 overflow-hidden px-3 text-left' : 'ml-auto w-11 justify-center',
          open && 'bg-[#f8f8f8]',
        )}
      >
        <span className="relative shrink-0 text-[#525252]">
          <NavIcon name="bell" className="h-5 w-5" />
          {unread > 0 && (
            <span aria-hidden="true" className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-white bg-[#e7000b]" />
          )}
        </span>
        {sidebar && !collapsed && <span>Notifications</span>}
      </button>
      {open && <OwnerNotificationsModal anchorRef={trigger} placement="below" onClose={() => setOpen(false)} />}
    </>
  )
}
