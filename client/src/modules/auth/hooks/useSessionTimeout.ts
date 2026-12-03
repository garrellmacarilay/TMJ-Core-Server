import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/shared/config/supabase'

export const INACTIVITY_LIMIT_MS = 15 * 60 * 1000 // 15 minutes of idle time
export const WARNING_BEFORE_MS = 60 * 1000 // warn 1 minute before forced logout

type ActivityEvent = 'mousemove' | 'keydown' | 'scroll' | 'click' | 'touchstart'

/** Pure idle state for a given idle duration (unit-tested). */
export function idleState(elapsedMs: number): 'active' | 'warning' | 'expired' {
  if (elapsedMs >= INACTIVITY_LIMIT_MS) return 'expired'
  if (elapsedMs >= INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS) return 'warning'
  return 'active'
}

/**
 * useSessionTimeout
 *
 * Idle timeout for every signed-in role (TMJ-013; originally HR-only, US-3.0
 * "Session timeout and security validations").
 *
 *  - Activity (mouse, keyboard, scroll, click, touch) resets the idle clock.
 *  - `WARNING_BEFORE_MS` before the limit a warning is shown. Activity does NOT
 *    dismiss it; only `staySignedIn()` does.
 *  - The state is recomputed from the wall clock every second and whenever the
 *    tab becomes visible, so a sleeping laptop or a throttled background tab
 *    signs out as soon as it wakes instead of getting a fresh countdown.
 *  - On expiry it signs out of Supabase Auth and calls `onSignOut`.
 *
 * Governed category (AGENTS.md): Authentication & sessions. Client-side idle
 * layer only; it does not alter session/JWT configuration or auth middleware.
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

  const onSignOutRef = useRef(onSignOut)
  onSignOutRef.current = onSignOut

  const lastActivityRef = useRef<number>(Date.now())
  const warningRef = useRef(false)
  const expiredRef = useRef(false)

  const resetTimers = () => {
    lastActivityRef.current = Date.now()
    warningRef.current = false
    expiredRef.current = false
    setExpired(false)
    setShowWarning(false)
    setWarningRemainingMs(0)
  }

  const staySignedIn = resetTimers

  useEffect(() => {
    if (!enabled) return

    resetTimers()

    const onActivity = () => {
      // While the warning is up, only the "Stay signed in" button counts.
      if (expiredRef.current || warningRef.current) return
      lastActivityRef.current = Date.now()
    }

    const check = async () => {
      if (expiredRef.current) return
      const elapsed = Date.now() - lastActivityRef.current
      const state = idleState(elapsed)
      if (state === 'expired') {
        expiredRef.current = true
        warningRef.current = false
        setShowWarning(false)
        await supabase.auth.signOut()
        setExpired(true)
        onSignOutRef.current?.()
      } else if (state === 'warning') {
        warningRef.current = true
        setShowWarning(true)
        setWarningRemainingMs(INACTIVITY_LIMIT_MS - elapsed)
      }
    }

    const events: ActivityEvent[] = ['mousemove', 'keydown', 'scroll', 'click', 'touchstart']
    events.forEach((event) => window.addEventListener(event, onActivity, { passive: true }))
    // visibilitychange fires on document, not window. It triggers a check
    // (not an activity reset) so waking from sleep signs out immediately.
    document.addEventListener('visibilitychange', check)
    const poll = window.setInterval(check, 1000)

    return () => {
      events.forEach((event) => window.removeEventListener(event, onActivity))
      document.removeEventListener('visibilitychange', check)
      clearInterval(poll)
    }
  }, [enabled]) // eslint-disable-line react-hooks/exhaustive-deps

  return { expired, showWarning, warningRemainingMs, staySignedIn }
}
