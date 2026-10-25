import { useState, FormEvent } from 'react'
import { supabase } from '@/shared/config/supabase'
import './LoginForm.css'

interface LoginFormProps {
  onLoginSuccess?: (user: unknown) => void
  onBackToLanding?: () => void
}

export default function LoginForm({ onLoginSuccess, onBackToLanding }: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    if (!email || !password) {
      setError('Please fill in all fields.')
      setLoading(false)
      return
    }

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        setError(authError.message)
      } else {
        setSuccess('Logged in successfully!')
        if (onLoginSuccess) {
          onLoginSuccess(data.user)
        }
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleFacebookLogin = async () => {
    setError('')
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'facebook',
      })
      if (authError) setError(authError.message)
    } catch (err) {
      setError('Facebook authentication failed.')
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-content">
          <button type="button" className="login-brand" onClick={onBackToLanding} disabled={!onBackToLanding} aria-label="Back to TMJ Manpower Services home">
            <img src="/images/login/35bc1.png" width="90" height="90" alt="TMJ Manpower Services" />
          </button>
          <div className="login-heading">
            <h1 id="login-title">Welcome back!</h1>
            <p>We are happy to see you again</p>
          </div>
          {error && <div className="login-message login-error" role="alert">{error}</div>}
          {success && <div className="login-message login-success" role="status">{success}</div>}
          <form onSubmit={handleLogin} className="login-form" aria-busy={loading}>
            <div className="login-field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby="email-help" required />
              <p id="email-help" className="login-help">We'll send a verification link to this address</p>
            </div>
            <div className="login-field">
              <label htmlFor="password">Password</label>
              <div className="login-password">
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="password-help" required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="login-visibility">
                  <img src="/images/login/640e8.svg" alt="" />
                </button>
              </div>
              <p id="password-help" className="login-help">Use 8 or more characters with a mix of letters and numbers</p>
            </div>
            <label className="login-remember" htmlFor="remember">
              <input id="remember" type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span>Remember me</span>
            </label>
            <button type="submit" disabled={loading} className="login-submit">{loading ? 'Logging in...' : 'Login'}</button>
          </form>
          <p className="login-divider">or</p>
          <button type="button" onClick={handleFacebookLogin} className="login-facebook">Login with Facebook</button>
        </div>
      </section>
      <div className="login-photo">
        <img src="/images/login/d69c3.png" alt="TMJ team gathered together in their company uniforms" loading="lazy" />
      </div>
    </main>
  )
}
