import { useState, useEffect } from 'react'
import { supabase } from './lib/supabase'

function App() {
  const [message, setMessage] = useState('')
  const [supabaseStatus, setSupabaseStatus] = useState({
    server: { connected: null, data: null },
    client: { connected: null, data: null },
  })

  useEffect(() => {
    // Fetch from Express backend
    fetch('/api/hello')
      .then(res => res.json())
      .then(data => setMessage(data.message))
      .catch(err => console.error('Failed to fetch:', err))

    // Check Supabase via Express server
    fetch('/api/supabase-status')
      .then(res => res.json())
      .then(data =>
        setSupabaseStatus(prev => ({
          ...prev,
          server: { connected: data.connected, data: data.data },
        }))
      )
      .catch(() =>
        setSupabaseStatus(prev => ({
          ...prev,
          server: { connected: false, data: null },
        }))
      )

    // Check Supabase directly from client
    const checkClientSupabase = async () => {
      try {
        const { data, error } = await supabase
          .from('test_connection')
          .select('*')
          .limit(1)

        setSupabaseStatus(prev => ({
          ...prev,
          client: {
            connected: !error,
            data: error ? null : data,
          },
        }))
      } catch {
        setSupabaseStatus(prev => ({
          ...prev,
          client: { connected: false, data: null },
        }))
      }
    }
    checkClientSupabase()
  }, [])

  const StatusBadge = ({ connected, label }) => (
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

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>TMJ App</h1>
      <p>
        Backend says: <strong>{message || 'Loading...'}</strong>
      </p>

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
              marginTop: '1rem',
              padding: '0.8rem',
              background: '#f8f9fa',
              borderRadius: '8px',
              fontSize: '0.9rem',
            }}
          >
            <strong>Test data:</strong>{' '}
            {supabaseStatus.client.data[0]?.message}
          </div>
        )}
      </div>
    </div>
  )
}

export default App

