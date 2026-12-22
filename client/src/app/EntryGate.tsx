import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import LandingPage from '@/modules/marketing/components/LandingPage'
import { isSupabaseAuthKey, mightHaveSession } from '@/modules/auth/sessionHint'

// App holds the Supabase client (~57 KB gzipped), session handling and every signed-in screen.
// An anonymous visit to '/' renders the landing page without downloading any of it.
const App = lazy(() => import('./App'))

export default function EntryGate() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [appNeeded, setAppNeeded] = useState(() => mightHaveSession([localStorage, sessionStorage], window.location))
  const showApp = appNeeded || pathname !== '/'

  // Once App is loaded it stays: it renders '/' itself (dashboards, and the landing page after logout).
  useEffect(() => {
    if (showApp) setAppNeeded(true)
  }, [showApp])

  // A sign-in in another tab reached open tabs through Supabase before; keep that.
  useEffect(() => {
    if (showApp) return
    const onStorage = (event: StorageEvent) => { if (isSupabaseAuthKey(event.key)) setAppNeeded(true) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [showApp])

  if (!showApp) {
    return <LandingPage onNavigateToLogin={() => navigate('/login')} onNavigateToSignup={() => navigate('/signup')} />
  }
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center font-sans bg-white dark:bg-zinc-950">
        <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">Loading…</p>
      </div>
    }>
      <App />
    </Suspense>
  )
}
