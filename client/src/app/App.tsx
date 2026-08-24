import { useState, useEffect } from 'react'
import { supabase } from '../shared/config/supabase'
import { useSession } from '../modules/auth/hooks/useSession'
import LoginForm from '../modules/auth/components/LoginForm'
import LandingPage from '../modules/marketing/components/LandingPage'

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
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.4rem',
        padding: '0.3rem 0.8rem',
        borderRadius: '999px',
        fontSize: '0.85rem',
        fontWeight: 600,
        background:
          connected === null
            ? '#f0f0f0'
            : connected
            ? '#d4edda'
            : '#f8d7da',
        color:
          connected === null
            ? '#666'
            : connected
            ? '#155724'
            : '#721c24',
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background:
            connected === null
              ? '#999'
              : connected
              ? '#28a745'
              : '#dc3545',
        }}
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
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif' }}>
        <p style={{ color: '#666', fontSize: '1.1rem' }}>Loading session...</p>
      </div>
    )
  }

  // If user is authenticated, direct them to Dashboard
  if (session) {
    return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif', maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '1rem', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.8rem', color: '#111' }}>TMJ Dashboard</h1>
          <p style={{ margin: '0.2rem 0 0 0', color: '#666', fontSize: '0.9rem' }}>
            Welcome, <strong>{session.user?.email}</strong>
          </p>
        </div>
        <button
          onClick={handleLogout}
          style={{
            backgroundColor: '#fff',
            color: '#dc3545',
            border: '1px solid #dc3545',
            borderRadius: '6px',
            padding: '0.5rem 1rem',
            fontSize: '0.9rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            const target = e.currentTarget
            target.style.backgroundColor = '#dc3545'
            target.style.color = '#fff'
          }}
          onMouseLeave={(e) => {
            const target = e.currentTarget
            target.style.backgroundColor = '#fff'
            target.style.color = '#dc3545'
          }}
        >
          Logout
        </button>
      </div>

      <div style={{ padding: '1.5rem', backgroundColor: '#f8f9fa', borderRadius: '8px', border: '1px solid #e9ecef', marginBottom: '1.5rem' }}>
        <p style={{ margin: 0, fontSize: '1.1rem' }}>
          Backend API says: <strong>{message || 'Loading...'}</strong>
        </p>
      </div>

      <div style={{ marginTop: '1.5rem' }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.8rem' }}>
          Supabase Connection Status
        </h2>
        <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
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
          <div
            style={{
              marginTop: '1.5rem',
              padding: '1rem',
              background: '#e8f5e9',
              border: '1px solid #c8e6c9',
              borderRadius: '8px',
              fontSize: '0.95rem',
              color: '#2e7d32'
            }}
          >
            <strong>Connection verified:</strong> {supabaseStatus.client.data[0]?.message}
          </div>
        )}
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
