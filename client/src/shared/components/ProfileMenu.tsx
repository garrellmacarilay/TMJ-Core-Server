import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { User } from '@supabase/supabase-js'
import { cn } from '@/lib/utils'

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
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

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
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          show()
        }
      }}
      className={cn('focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]', className)}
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
        className="fixed z-50 flex h-[160px] max-h-[calc(100dvh-16px)] w-[260px] max-w-[calc(100vw-16px)] flex-col gap-3 overflow-y-auto rounded-[14px] border border-[#e2e8f0] bg-white p-2 font-sans text-[#0d0d0d] shadow-[0_6px_20px_-2px_rgba(0,0,0,0.14)]"
      >
        <div role="presentation" className="flex h-12 shrink-0 items-center gap-2.5 p-2">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" width="40" height="40" className="size-10 shrink-0 rounded-full bg-[#ffd4b8] object-cover" />
          ) : (
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#ffd4b8] text-sm font-medium text-[#7c2d12]">
              {initials || 'A'}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-black">{name}</p>
            <p className="truncate text-xs text-[#525252]">{user.email}</p>
          </div>
        </div>
        <div role="separator" className="h-px shrink-0 bg-[#e2e8f0]" />
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={!onNavigate}
          onClick={() => {
            close(true)
            onNavigate?.('My Account')
          }}
          className="flex h-5 shrink-0 items-center gap-2.5 rounded-lg px-2 text-left text-sm hover:bg-[#feefe9] focus-visible:outline-2 focus-visible:outline-[#b83700] disabled:opacity-50"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" className="shrink-0">
            <path d="M12 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" stroke="currentColor" strokeWidth="1.35" />
            <path d="M3 15c0-3 2.625-4.5 6-4.5s6 1.5 6 4.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
          </svg>
          Account
        </button>
        <div role="separator" className="h-px shrink-0 bg-[#e2e8f0]" />
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            close(true)
            onLogout()
          }}
          className="flex h-5 shrink-0 items-center gap-2.5 rounded-lg px-2 text-left text-sm text-[#e7000b] hover:bg-[#fff1f2] focus-visible:outline-2 focus-visible:outline-[#b83700]"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" className="shrink-0">
            <path d="M6.75 15.75h-3a1.5 1.5 0 0 1-1.5-1.5V3.75a1.5 1.5 0 0 1 1.5-1.5h3M12 5.25 15.75 9 12 12.75M15.75 9h-9" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Log out
        </button>
      </div>,
      document.body,
    )}
  </>
}
