import { useState, useEffect } from 'react'
import { supabase } from '@/shared/config/supabase'
import { useSession } from '@/modules/auth/hooks/useSession'
import LoginForm from '@/modules/auth/components/LoginForm'
import LandingPage from '@/modules/marketing/components/LandingPage'
import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'
import ThemeToggle from '@/components/ThemeToggle'
import Card from '@/components/Card'

interface ConnectionData {
  id: string
  message: string
  created_at: string
}

interface SupabaseStatus {
  server: { connected: boolean | null; data: ConnectionData[] | null }
  client: { connected: boolean | null; data: ConnectionData[] | null }
}

export default function App() {
  const { session, loading: loadingSession } = useSession()
  const { theme } = useTheme() // Required by rule 8
  const [view, setView] = useState<'landing' | 'login'>('landing')
  const [message, setMessage] = useState('')
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatus>({
    server: { connected: null, data: null },
    client: { connected: null, data: null },
  })

  useEffect(() => {
    // 1. Fetch from Express backend
    fetch('/api/hello')
      .then((res) => res.json())
      .then((data) => setMessage(data.message))
      .catch((err) => console.error('Failed to fetch:', err))

    // 2. Check Supabase via Express server
    fetch('/api/supabase-status')
      .then((res) => res.json())
      .then((data) =>
        setSupabaseStatus((prev) => ({
          ...prev,
          server: { connected: data.connected, data: data.data },
        }))
      )
      .catch(() =>
        setSupabaseStatus((prev) => ({
          ...prev,
          server: { connected: false, data: null },
        }))
      )

    // 3. Check Supabase directly from client
    const checkClientSupabase = async () => {
      try {
        const { data, error } = await supabase
          .from('test_connection')
          .select('*')
          .limit(1)

        setSupabaseStatus((prev) => ({
          ...prev,
          client: {
            connected: !error,
            data: (error ? null : data) as ConnectionData[] | null,
          },
        }))
      } catch {
        setSupabaseStatus((prev) => ({
          ...prev,
          client: { connected: false, data: null },
        }))
      }
    }
    checkClientSupabase()
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setView('landing')
  }

  const StatusBadge = ({ connected, label }: { connected: boolean | null; label: string }) => (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold font-sans",
        connected === null
          ? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          : connected
          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400"
          : "bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-400"
      )}
    >
      <span
        className={cn(
          "w-2 h-2 rounded-full",
          connected === null
            ? "bg-zinc-400 dark:bg-zinc-500"
            : connected
            ? "bg-emerald-500"
            : "bg-red-500"
        )}
      />
      {label}:{' '}
      {connected === null
        ? 'Checking...'
        : connected
        ? 'Connected'
        : 'Disconnected'}
    </span>
  )

  if (loadingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans bg-white dark:bg-zinc-950">
        <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">Loading session...</p>
      </div>
    )
  }

  // If user is authenticated, direct them to Dashboard
  if (session) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
        <div className="p-8 max-w-3xl mx-auto font-sans">
          <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-zinc-200 dark:border-zinc-800 pb-6 mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                TMJ Dashboard
              </h1>
              <p className="text-zinc-500 dark:text-zinc-400 text-sm mt-1">
                Welcome, <strong className="text-zinc-800 dark:text-zinc-200">{session.user?.email}</strong>
              </p>
            </div>
            <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
              <ThemeToggle />
              <button
                onClick={handleLogout}
                className="bg-transparent text-red-600 hover:bg-red-600 hover:text-white border border-red-600 dark:border-red-500 dark:text-red-500 dark:hover:bg-red-500 dark:hover:text-zinc-950 px-4 py-2 text-sm font-semibold rounded-default cursor-pointer transition-all"
              >
                Logout
              </button>
            </div>
          </header>

          <Card variant="outline" className="mb-6 border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50">
            <p className="text-lg text-zinc-700 dark:text-zinc-300">
              Backend API status: <strong className="text-primary font-semibold">{message || 'Loading...'}</strong>
            </p>
          </Card>

          <div className="mt-8">
            <h2 className="text-xl font-bold mb-4 text-zinc-800 dark:text-zinc-200">
              Supabase Connection Status
            </h2>
            <div className="flex gap-3 flex-wrap">
              <StatusBadge
                connected={supabaseStatus.server.connected}
                label="Server"
              />
              <StatusBadge
                connected={supabaseStatus.client.connected}
                label="Client"
              />
            </div>

            {supabaseStatus.client.connected && supabaseStatus.client.data && (
              <div className="mt-6 p-4 bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800/50 rounded-default text-emerald-800 dark:text-emerald-300 text-sm animate-fade-in">
                <strong>Connection verified:</strong> {supabaseStatus.client.data[0]?.message}
              </div>
            )}
          </div>
        </div>
      </div>
    )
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
