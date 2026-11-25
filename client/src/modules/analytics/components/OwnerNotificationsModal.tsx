import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import './OwnerPortal.css'

const assetRoot = '/images/owner-notifications'

type NotificationCategory = 'All' | 'Compliance' | 'Documents' | 'Dispatch'

interface OwnerNotificationsModalProps {
  anchorRef?: RefObject<HTMLElement | null>
  items?: NotificationItem[]
  onClose: () => void
  onMarkRead?: (id: string) => void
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

const defaultNotifications: NotificationItem[] = [
  {
    avatar: 'avatar-approved.png',
    category: 'Documents',
    id: 'resume-approved',
    message: 'Maria Santos approved your Resume / Bio Data',
    relativeTime: '2 hours ago',
    status: 'approved',
    timestamp: 'Today, 9:14am',
    unread: true,
  },
  {
    avatar: 'avatar-rejected.png',
    category: 'Documents',
    detail: "Please re-upload a clearer scan — the current copy isn't legible enough to verify.",
    id: 'philhealth-rejected',
    message: 'Maria Santos rejected your PhilHealth MDR',
    relativeTime: '3 hours ago',
    status: 'rejected',
    timestamp: 'Today, 8:02am',
    unread: true,
  },
  {
    avatar: 'avatar-expiring.png',
    category: 'Compliance',
    highlight: true,
    id: 'nbi-expiring',
    message: 'Your NBI Clearance expires in 12 days',
    relativeTime: '1 day ago',
    timestamp: 'Yesterday, 6:40pm',
    unread: true,
  },
  {
    avatar: 'avatar-renewal.png',
    category: 'Compliance',
    id: 'contract-renewal',
    message: 'Your contract renewal is being processed',
    relativeTime: '1 week ago',
    timestamp: 'Jul 5, 4:30pm',
    unread: false,
  },
]

/** Compact Figma 10:2873 notifications popover anchored below the active bell. */
export default function OwnerNotificationsModal({ anchorRef, items = defaultNotifications, onClose, onMarkRead }: OwnerNotificationsModalProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>('All')
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())
  const [position, setPosition] = useState({ left: 8, maxHeight: 480, top: 72 })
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
      const top = (rect?.bottom ?? 64) + 8
      setPosition({
        left: Math.max(8, Math.min((rect?.right ?? window.innerWidth - 8) - width, window.innerWidth - width - 8)),
        maxHeight: Math.max(96, Math.min(480, window.innerHeight - top - 8)),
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
  }, [anchorRef, onClose])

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
                unreadIds.forEach((id) => onMarkRead?.(id))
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

        <p className="sr-only" aria-live="polite">{allRead ? 'All notifications marked as read.' : ''}</p>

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
          {visibleNotifications.length === 0 && <li className="owner-notifications__empty">No notifications in this category.</li>}
        </ul>
      </section>,
    document.body,
  )
}
