import { useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import OwnerNotificationsModal from '@/modules/analytics/components/OwnerNotificationsModal'
import { useMyNotifications } from '@/modules/notifications/notifications.api'
import NavIcon from '@/shared/components/NavIcon'

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]'

interface NotificationBellProps {
  /** `floating`: fixed to the top-right of the viewport on desktop. `topbar`: an icon button in the mobile top bar (the same corner). */
  variant: 'floating' | 'topbar'
}

/**
 * The notification bell, rendered once by the shared navigation (AppSidebar), so every page of every role
 * that shows notifications has it in the same place: the top-right of the viewport. It lists only the
 * signed-in user's own notifications: the server filters by the caller, and the database allows no one to
 * read another person's rows.
 */
export default function NotificationBell({ variant }: NotificationBellProps) {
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
          'relative flex size-11 shrink-0 items-center justify-center text-black transition-colors hover:bg-[#f8f8f8]',
          FOCUS_RING,
          variant === 'floating'
            ? 'fixed right-1.5 top-1.5 z-40 size-9 rounded-full border border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)] max-lg:hidden print:hidden'
            : 'ml-auto rounded-lg',
          open && 'bg-[#f8f8f8]',
        )}
      >
        <NavIcon name="bell" className="h-5 w-5" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2.5 rounded-full border-2 border-white bg-[#e7000b]" />
        )}
      </button>
      {open && <OwnerNotificationsModal anchorRef={trigger} placement="below" onClose={() => setOpen(false)} />}
    </>
  )
}
