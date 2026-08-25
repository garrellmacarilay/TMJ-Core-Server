import { useState } from 'react'
import { supabase } from '@/shared/config/supabase'
import { useSession } from '@/modules/auth/hooks/useSession'
import LoginForm from '@/modules/auth/components/LoginForm'
import LandingPage from '@/modules/marketing/components/LandingPage'
import Dashboard from '@/modules/analytics/components/Dashboard'

export default function App() {
  const { session, loading: loadingSession } = useSession()
  const [view, setView] = useState<'landing' | 'login'>('landing')

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setView('landing')
  }

  if (loadingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans bg-white dark:bg-zinc-950">
        <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">Loading session...</p>
      </div>
    )
  }

  // If user is authenticated, direct them to Dashboard
  if (session) {
    return <Dashboard user={session.user} onLogout={handleLogout} />
  }

  // Unauthenticated views
  if (view === 'landing') {
    return <LandingPage onNavigateToLogin={() => setView('login')} />
  }

  return (
    <LoginForm 
      onBackToLanding={() => setView('landing')} 
    />
  )
}
