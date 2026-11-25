import { useEffect, useRef, useState } from 'react'
import './OwnerPortal.css'

const assetRoot = '/images/owner-notifications'

type NotificationCategory = 'All' | 'Compliance' | 'Documents' | 'Dispatch'

interface OwnerNotificationsModalProps {
  onClose: () => void
}

interface NotificationItem {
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

const tabs: Array<{ category: NotificationCategory; count: number }> = [
  { category: 'All', count: 4 },
  { category: 'Compliance', count: 2 },
  { category: 'Documents', count: 2 },
  { category: 'Dispatch', count: 0 },
]

const statusAssets = {
  approved: 'status-approved.svg',
  rejected: 'status-rejected.svg',
}

const notifications: NotificationItem[] = [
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

/** Figma 10:3004 notification dialog with local-only filter and read state. */
export default function OwnerNotificationsModal({ onClose }: OwnerNotificationsModalProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>('All')
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())
  const visibleNotifications = activeCategory === 'All'
    ? notifications
    : notifications.filter((notification) => notification.category === activeCategory)
  const allRead = notifications.every((notification) => !notification.unread || readIds.has(notification.id))

  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab' || !dialogRef.current) return
      const buttons = Array.from(dialogRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const firstButton = buttons[0]
      const lastButton = buttons.at(-1)
      if (!firstButton || !lastButton) return

      if (event.shiftKey && (document.activeElement === dialogRef.current || document.activeElement === firstButton)) {
        event.preventDefault()
        lastButton.focus()
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault()
        firstButton.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      trigger?.focus()
    }
  }, [onClose])

  return (
    <div
      className="owner-notifications__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        ref={dialogRef}
        id="owner-notifications-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-notifications-title"
        tabIndex={-1}
        className="owner-notifications"
      >
        <header className="owner-notifications__header">
          <h2 id="owner-notifications-title">Your Notifications</h2>
          <button
            type="button"
            aria-disabled={allRead}
            onClick={() => {
              if (!allRead) {
                setReadIds(new Set(notifications.filter((notification) => notification.unread).map((notification) => notification.id)))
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
      </section>
    </div>
  )
}
