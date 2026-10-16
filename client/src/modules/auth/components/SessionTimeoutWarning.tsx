import { useEffect, useState } from 'react'

interface SessionTimeoutWarningProps {
  open: boolean
  remainingMs: number
  onStaySignedIn: () => void
  onSignOut: () => void
}

/**
 * Modal shown to HR portal users when their idle session is about to expire.
 * Offers a "Stay signed in" action that resets the idle clock and a "Sign out"
 * fallback that ends the session immediately.
 */
export default function SessionTimeoutWarning({
  open,
  remainingMs,
  onStaySignedIn,
  onSignOut,
}: SessionTimeoutWarningProps) {
  const [seconds, setSeconds] = useState(Math.max(0, Math.ceil(remainingMs / 1000)))

  useEffect(() => {
    if (!open) return
    setSeconds(Math.max(0, Math.ceil(remainingMs / 1000)))
    const id = window.setInterval(() => {
      setSeconds((s) => Math.max(0, s - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [open, remainingMs])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-fade-in">
      <div className="w-full max-w-sm rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-50 border border-amber-200">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-600">
              <path d="M10.283 3.558l-7.5 8a1 1 0 0 0 0 1.26l7.5 8a1 1 0 0 0 1.26 0l7.5-8a1 1 0 0 0 0-1.26l-7.5-8a1 1 0 0 0-1.26 0z" />
              <line x1="12" y1="9" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-zinc-900">Session about to expire</h2>
            <p className="mt-1 text-sm text-zinc-500">
              You have been inactive for a while. Your session will expire in{' '}
              <strong className="text-zinc-900">{seconds}</strong> second{seconds === 1 ? '' : 's'}.
            </p>
          </div>
        </div>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onSignOut}
            className="flex-1 rounded-lg border border-zinc-300 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Sign out
          </button>
          <button
            type="button"
            onClick={onStaySignedIn}
            className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-600"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  )
}