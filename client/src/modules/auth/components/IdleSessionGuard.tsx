import { supabase } from '@/shared/config/supabase'
import { queryClient } from '@/app/query-client'
import { useSession } from '../hooks/useSession'
import { useSessionTimeout } from '../hooks/useSessionTimeout'
import SessionTimeoutWarning from './SessionTimeoutWarning'

/**
 * Idle timeout for every signed-in role (TMJ-013). Mounted once beside the app
 * so each role's screen is covered. Both the "Sign out" button and the idle
 * expiry drop the cached records (RA 10173), like a manual logout.
 */
export default function IdleSessionGuard() {
  const { session } = useSession()
  const { showWarning, warningRemainingMs, staySignedIn } = useSessionTimeout(
    Boolean(session),
    () => queryClient.clear()
  )

  return (
    <SessionTimeoutWarning
      open={showWarning}
      remainingMs={warningRemainingMs}
      onStaySignedIn={staySignedIn}
      onSignOut={async () => {
        await supabase.auth.signOut()
        queryClient.clear()
      }}
    />
  )
}
