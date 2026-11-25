import { useEffect, useRef } from 'react'
import type { User } from '@supabase/supabase-js'

const assetRoot = '/images/owner-portal'

interface OwnerProfileMenuProps {
  onAccount: () => void
  onClose: () => void
  onLogout: () => void
  user: User
}

/** Figma 10:3676 profile popover for the Agency Owner sidebar. */
export default function OwnerProfileMenu({ onAccount, onClose, onLogout, user }: OwnerProfileMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const displayName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Agency Owner'
  const email = user.email || 'Email unavailable'

  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    menuRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab' || !menuRef.current) return
      const buttons = Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const firstButton = buttons[0]
      const lastButton = buttons.at(-1)
      if (!firstButton || !lastButton) return

      if (event.shiftKey && (document.activeElement === menuRef.current || document.activeElement === firstButton)) {
        event.preventDefault()
        lastButton.focus()
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault()
        firstButton.focus()
      }
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node) || menuRef.current?.contains(target)) return
      if (target instanceof Element && target.closest('[aria-controls="owner-profile-menu"]')) return
      onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
      trigger?.focus()
    }
  }, [onClose])

  return (
    <div
      ref={menuRef}
      id="owner-profile-menu"
      role="dialog"
      aria-modal="false"
      aria-labelledby="owner-profile-menu-name"
      aria-describedby="owner-profile-menu-email"
      tabIndex={-1}
      className="owner-profile-menu"
    >
      <div className="owner-profile-menu__header">
        <span className="owner-profile-menu__avatar" aria-hidden="true">
          <img src={`${assetRoot}/profile-menu-avatar.png`} alt="" />
        </span>
        <span className="owner-profile-menu__identity">
          <strong id="owner-profile-menu-name">{displayName}</strong>
          <span id="owner-profile-menu-email">{email}</span>
        </span>
      </div>

      <span className="owner-profile-menu__divider" aria-hidden="true" />

      <button
        type="button"
        className="owner-profile-menu__row owner-profile-menu__account"
        onClick={() => {
          onClose()
          onAccount()
        }}
      >
        <img src={`${assetRoot}/profile-menu-account.svg`} alt="" />
        <span>Account</span>
      </button>

      <span className="owner-profile-menu__divider" aria-hidden="true" />

      <button
        type="button"
        className="owner-profile-menu__row owner-profile-menu__logout"
        onClick={() => {
          onClose()
          onLogout()
        }}
      >
        <img src={`${assetRoot}/profile-menu-logout.svg`} alt="" />
        <span>Log out</span>
      </button>
    </div>
  )
}
