import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { User } from '@supabase/supabase-js'
import { cn } from '@/lib/utils'
import UserAvatar from '@/shared/components/UserAvatar'
import './ProfileMenu.css'

const assetRoot = '/images/owner-portal'

interface ProfileMenuProps {
  user: User
  onLogout: () => void
  onNavigate?: (page: string) => void
  displayName?: string
  avatarUrl?: string
  className?: string
  children: ReactNode
}

export default function ProfileMenu({ user, onLogout, onNavigate, displayName, avatarUrl, className, children }: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  const name = String(displayName || user.user_metadata?.full_name || user.email || 'Account')

  function close(restoreFocus = false) {
    setOpen(false)
    if (restoreFocus) trigger.current?.focus()
  }

  function updatePosition() {
    const rect = trigger.current?.getBoundingClientRect()
    if (!rect) return
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 268)),
      top: Math.max(8, Math.min(rect.top >= 168 ? rect.top - 168 : rect.bottom + 8, window.innerHeight - 168)),
    })
  }

  function show() {
    updatePosition()
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()

    const dismiss = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const reposition = () => updatePosition()

    document.addEventListener('pointerdown', dismiss)
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open])

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])
    const index = items.indexOf(document.activeElement as HTMLButtonElement)

    if (event.key === 'Escape') {
      event.preventDefault()
      close(true)
      return
    }
    if (event.key === 'Tab') {
      close()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || items.length === 0) return

    event.preventDefault()
    const next = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
  }

  return <>
    <button
      ref={trigger}
      type="button"
      aria-label="Profile menu"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      onClick={() => open ? close() : show()}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          show()
        }
      }}
      className={cn('profile-menu-trigger', className)}
    >
      {children}
    </button>
    {open && createPortal(
      <div
        ref={menu}
        id={id}
        role="menu"
        aria-label="Profile"
        style={position}
        onKeyDown={handleKey}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== trigger.current) close()
        }}
        className="profile-menu-popover"
      >
        <div role="presentation" className="profile-menu-popover__header">
          <span className="profile-menu-popover__avatar" aria-hidden="true">
            <UserAvatar src={avatarUrl} fallback={`${assetRoot}/profile-menu-avatar.png`} size={40} />
          </span>
          <div className="profile-menu-popover__identity">
            <p>{name}</p>
            <p>{user.email || 'Email unavailable'}</p>
          </div>
        </div>
        <div role="separator" className="profile-menu-popover__divider" />
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={!onNavigate}
          onClick={() => {
            close(true)
            onNavigate?.('My Account')
          }}
          className="profile-menu-popover__row"
        >
          <img src={`${assetRoot}/profile-menu-account.svg`} alt="" width="18" height="18" />
          Account
        </button>
        <div role="separator" className="profile-menu-popover__divider" />
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            close(true)
            onLogout()
          }}
          className="profile-menu-popover__row profile-menu-popover__row--logout"
        >
          <img src={`${assetRoot}/profile-menu-logout.svg`} alt="" width="18" height="18" />
          Log out
        </button>
      </div>,
      document.body,
    )}
  </>
}
