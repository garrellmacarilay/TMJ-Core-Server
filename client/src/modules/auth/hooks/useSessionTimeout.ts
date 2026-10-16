import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/shared/config/supabase'

const INACTIVITY_LIMIT_MS = 15 * 60 * 1000 // 15 minutes of idle time
const WARNING_BEFORE_MS = 60 * 1000 // warn 1 minute before forced logout

type ActivityEvent = 'mousemove' | 'keydown' | 'scroll' | 'click' | 'touchstart' | 'visibilitychange'

/**
 * useSessionTimeout
 *
 * Implements idle-timeout for the HR admin portal (US-3.0 acceptance criterion:
 * "Session timeout and security validations").
 *
 * Behaviour:
 *  - Tracks user activity (mouse, keyboard, scroll, click, touch).
 *  - After `INACTIVITY_LIMIT_MS` of no activity, signs the user out of Supabase
 *    Auth and reports `expired: true` so the host component can navigate to
 *    the landing page.
 *  - Fires a warning `WARNING_BEFORE_MS` before expiry so the UI can prompt
 *    the user to stay signed in; calling `staySignedIn()` resets the idle
 *    clock.
 *
 * Governed category (AGENTS.md): Authentication & sessions. This is a new
 * client-side idle-timer layer on top of the existing Supabase Auth session
 * flow used by US-2.0; it does not alter session/JWT configuration or the
 * auth middleware.
 */
export function useSessionTimeout(
  enabled: boolean = true,
  onSignOut?: () => void
): {
  expired: boolean
  showWarning: boolean
  warningRemainingMs: number
  staySignedIn: () => void
} {
  const [expired, setExpired] = useState(false)
  const [showWarning, setShowWarning] = useState(false)
  const [warningRemainingMs, setWarningRemainingMs] = useState(0)

  // Refs so the event handlers and interval never close over stale state.
  const expiredRef = useRef(expired)
  const showWarningRef = useRef(showWarning)
  const onSignOutRef = useRef(onSignOut)
  onSignOutRef.current = onSignOut

  const lastActivityRef = useRef<number>(Date.now())
  const timeoutRef = useRef<number | null>(null)
  const warningTimeoutRef = useRef<number | null>(null)
  const pollRef = useRef<number | null>(null)

  const resetTimers = () => {
    lastActivityRef.current = Date.now()
    expiredRef.current = false
    showWarningRef.current = false
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current)
      warningTimeoutRef.current = null
    }
    setExpired(false)
    setShowWarning(false)
    setWarningRemainingMs(0)
  }

  const onActivity = () => {
    if (expiredRef.current) return
    resetTimers()
  }

  const staySignedIn = () => {
    resetTimers()
  }

  useEffect(() => {
    if (!enabled) return

    resetTimers()

    const events: ActivityEvent[] = [
      'mousemove',
      'keydown',
      'scroll',
      'click',
      'touchstart',
      'visibilitychange',
    ]

    events.forEach((event) => window.addEventListener(event, onActivity, { passive: true }))

    // Poll so the warning countdown updates smoothly.
    pollRef.current = window.setInterval(() => {
      if (expiredRef.current) return
      const elapsed = Date.now() - lastActivityRef.current
      if (elapsed >= INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS) {
        showWarningRef.current = true
        setShowWarning(true)
        setWarningRemainingMs(WARNING_BEFORE_MS)
        // Arm the sign-out timer from here so we don't depend on a second
        // render cycle.
        if (timeoutRef.current) clearTimeout(timeoutRef.current)
        timeoutRef.current = window.setTimeout(async () => {
          await supabase.auth.signOut()
          expiredRef.current = true
          setExpired(true)
          onSignOutRef.current?.()
        }, WARNING_BEFORE_MS) as unknown as number
      } else {
        setWarningRemainingMs(INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS - elapsed)
      }
    }, 1000) as unknown as number

    return () => {
      events.forEach((event) => window.removeEventListener(event, onActivity))
      if (pollRef.current) clearInterval(pollRef.current)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      if (warningTimeoutRef.current) clearTimeout(warningTimeoutRef.current)
    }
  }, [enabled]) // eslint-disable-line react-hooks/exhaustive-deps

  return { expired, showWarning, warningRemainingMs, staySignedIn }
}