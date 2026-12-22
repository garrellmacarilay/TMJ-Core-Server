import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import './OwnerPortal.css'
import {
  useMarkAllMyNotificationsRead,
  useMyNotifications,
  type UserNotification,
} from '@/modules/notifications/notifications.api'

const assetRoot = '/images/owner-notifications'

type NotificationCategory = 'All' | 'Compliance' | 'Documents' | 'Dispatch'

interface OwnerNotificationsModalProps {
  anchorRef?: RefObject<HTMLElement | null>
  items?: NotificationItem[]
  onClose: () => void
  onMarkRead?: (id: string) => void
  /** `below` (default): under the bell, right-aligned. `right`: beside a bell in the sidebar, bottom-aligned with it. */
  placement?: 'below' | 'right'
}

export interface NotificationItem {
  avatar: string
  category: Exclude<NotificationCategory, 'All'>
  detail?: string
  highlight?: boolean
  id: string
  message: string
  relativeTime: string
  status?: 'approved' | 'rejected'
  timestamp: string
  unread: boolean
}

const categories: NotificationCategory[] = ['All', 'Compliance', 'Documents', 'Dispatch']

const statusAssets = {
  approved: 'status-approved.svg',
  rejected: 'status-rejected.svg',
}

const typePresentation: Record<UserNotification['type'], Pick<NotificationItem, 'avatar' | 'category' | 'status'>> = {
  Approval: { avatar: 'avatar-approved.png', category: 'Documents', status: 'approved' },
  Decline: { avatar: 'avatar-rejected.png', category: 'Documents', status: 'rejected' },
  Expiration: { avatar: 'avatar-expiring.png', category: 'Compliance' },
  Reminder: { avatar: 'avatar-renewal.png', category: 'Compliance' },
  Deployment: { avatar: 'avatar-renewal.png', category: 'Dispatch' },
}

function relativeTime(date: Date): string {
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

/** Map a stored notification (by its `notification_type` enum) to the Figma popover item. */
export function toNotificationItem(notification: Pick<UserNotification, 'id' | 'title' | 'message' | 'is_read' | 'created_at'> & { type: string }): NotificationItem {
  const createdAt = new Date(notification.created_at)
  return {
    ...(typePresentation[notification.type as UserNotification['type']] ?? typePresentation.Reminder),
    detail: notification.message || undefined,
    highlight: notification.type === 'Expiration' && !notification.is_read,
    id: notification.id,
    message: notification.title,
    relativeTime: relativeTime(createdAt),
    timestamp: createdAt.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
    unread: !notification.is_read,
  }
}

/** Compact Figma 10:2873 notifications popover anchored below the active bell. */
export default function OwnerNotificationsModal({ anchorRef, items: providedItems, onClose, onMarkRead, placement = 'below' }: OwnerNotificationsModalProps) {
  // Without caller-supplied items, the popover loads the signed-in user's own notifications.
  const selfLoaded = providedItems === undefined
  const myNotifications = useMyNotifications(selfLoaded)
  const markAllRead = useMarkAllMyNotificationsRead()
  const items = providedItems ?? (myNotifications.data?.data ?? []).map(toNotificationItem)
  const dialogRef = useRef<HTMLElement>(null)
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>('All')
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())
  const [position, setPosition] = useState<{ left: number; maxHeight: number; top?: number; bottom?: number }>({ left: 8, maxHeight: 480, top: 72 })
  const tabs = categories.map((category) => ({
    category,
    count: category === 'All' ? items.length : items.filter((notification) => notification.category === category).length,
  }))
  const visibleNotifications = activeCategory === 'All'
    ? items
    : items.filter((notification) => notification.category === activeCategory)
  const allRead = items.every((notification) => !notification.unread || readIds.has(notification.id))

  useEffect(() => {
    const trigger = anchorRef?.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    const updatePosition = () => {
      const rect = anchorRef?.current?.getBoundingClientRect()
      const width = Math.min(420, window.innerWidth - 16)
      if (placement === 'right' && rect && rect.right + 8 + width <= window.innerWidth - 8) {
        // Beside the sidebar bell, its bottom edge level with the bell's, so it never runs off the screen.
        setPosition({ left: rect.right + 8, bottom: Math.max(8, window.innerHeight - rect.bottom), maxHeight: Math.max(96, Math.min(480, rect.bottom - 8)) })
        return
      }
      // Leave room for the header, filters and a notification on short screens.
      const minPanelHeight = 240
      const top = Math.max(8, Math.min((rect?.bottom ?? 64) + 8, window.innerHeight - minPanelHeight - 8))
      setPosition({
        left: Math.max(8, Math.min((rect?.right ?? window.innerWidth - 8) - width, window.innerWidth - width - 8)),
        maxHeight: Math.min(480, window.innerHeight - top - 8),
        top,
      })
    }
    const dismiss = (event: PointerEvent) => {
      if (!dialogRef.current?.contains(event.target as Node) && !anchorRef?.current?.contains(event.target as Node)) onClose()
    }

    updatePosition()
    dialogRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', dismiss)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      trigger?.focus()
    }
  }, [anchorRef, onClose, placement])

  return createPortal(
      <section
        ref={dialogRef}
        id="owner-notifications-modal"
        role="dialog"
        aria-labelledby="owner-notifications-title"
        tabIndex={-1}
        style={position}
        className="owner-notifications"
      >
        <header className="owner-notifications__header">
          <h2 id="owner-notifications-title">Your Notifications</h2>
          <button
            type="button"
            aria-disabled={allRead}
            onClick={() => {
              if (!allRead) {
                const unreadIds = items.filter((notification) => notification.unread).map((notification) => notification.id)
                setReadIds(new Set(unreadIds))
                if (selfLoaded) {
                  markAllRead.mutate(undefined, { onError: () => setReadIds(new Set()) })
                } else {
                  unreadIds.forEach((id) => onMarkRead?.(id))
                }
              }
            }}
            className="owner-notifications__mark-read"
          >
            <img src={`${assetRoot}/mark-read.svg`} alt="" />
            Mark all as read
          </button>
        </header>

        <div role="tablist" aria-label="Notification categories" className="owner-notifications__tabs">
          {tabs.map((tab) => {
            const active = activeCategory === tab.category
            return (
              <button
                key={tab.category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(tab.category)}
                className={`owner-notifications__tab owner-notifications__tab--${tab.category.toLowerCase()} ${active ? 'is-active' : ''}`}
              >
                {tab.category}
                <span>{tab.count}</span>
              </button>
            )
          })}
        </div>

        <p className="sr-only" aria-live="polite">{allRead && items.length > 0 ? 'All notifications marked as read.' : ''}</p>
        {markAllRead.isError && <p role="alert" className="owner-notifications__empty">Could not mark notifications as read. Try again.</p>}

        <ul className="owner-notifications__list" aria-label={`${activeCategory} notifications`}>
          {visibleNotifications.map((notification) => {
            const unread = notification.unread && !readIds.has(notification.id)
            return (
              <li key={notification.id} className={`owner-notifications__item ${notification.highlight ? 'is-highlighted' : ''}`}>
                <div className="owner-notifications__row">
                  <span className={`owner-notifications__avatar owner-notifications__avatar--${notification.status || 'plain'}`} aria-hidden="true">
                    <img src={`${assetRoot}/${notification.avatar}`} alt="" />
                    {notification.status && (
                      <span className={`owner-notifications__status owner-notifications__status--${notification.status}`}>
                        <img src={`${assetRoot}/${statusAssets[notification.status]}`} alt="" />
                      </span>
                    )}
                  </span>

                  <span className="owner-notifications__copy">
                    <strong>{notification.message}</strong>
                    <span>{notification.timestamp}</span>
                  </span>

                  <span className="owner-notifications__time">
                    {unread ? <img src={`${assetRoot}/unread.svg`} alt="Unread" /> : <span aria-hidden="true" />}
                    <span>{notification.relativeTime}</span>
                  </span>
                </div>

                {notification.detail && <p className="owner-notifications__detail">{notification.detail}</p>}
              </li>
            )
          })}
          {selfLoaded && myNotifications.isLoading && <li role="status" className="owner-notifications__empty">Loading notifications…</li>}
          {selfLoaded && myNotifications.isError && <li role="alert" className="owner-notifications__empty">Unable to load notifications.</li>}
          {!(selfLoaded && (myNotifications.isLoading || myNotifications.isError)) && visibleNotifications.length === 0 && <li className="owner-notifications__empty">No notifications in this category.</li>}
        </ul>
      </section>,
    anchorRef?.current?.closest('#app-sidebar-drawer') ?? document.body,
  )
}
