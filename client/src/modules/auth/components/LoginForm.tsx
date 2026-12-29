import { useState, FormEvent } from 'react'
import { supabase, setRememberMe as persistSession } from '@/shared/config/supabase'
import './LoginForm.css'

interface LoginFormProps {
  onLoginSuccess?: (user: unknown) => void
  onBackToLanding?: () => void
  onNavigateToSignup?: () => void
  /** Shown on arrival, e.g. after a failed Facebook or email-link redirect. */
  initialError?: string
}

export default function LoginForm({ onLoginSuccess, onBackToLanding, onNavigateToSignup, initialError = '' }: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(initialError)
  const [success, setSuccess] = useState('')
  const [forgotMode, setForgotMode] = useState(false)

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
      persistSession(rememberMe)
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

  // TMJ-012: same reply whether or not the email has an account, so the
  // form cannot be used to discover who is registered (RA 10173).
  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!email) {
      setError('Enter your email address.')
      return
    }
    setLoading(true)
    try {
      await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    } catch {
      // Deliberately ignored; see above.
    } finally {
      setLoading(false)
    }
    setSuccess('If that email has an account, a reset link has been sent.')
  }

  const handleFacebookLogin = async () => {
    setError('')
    try {
      persistSession(rememberMe)
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'facebook',
        options: { redirectTo: window.location.origin },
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
          {onBackToLanding && <button type="button" className="login-help login-back" onClick={onBackToLanding}><span aria-hidden="true">← </span>Back to home</button>}
          <div className="login-heading">
            <h1 id="login-title">Welcome back!</h1>
            <p>We are happy to see you again</p>
          </div>
          {error && <div className="login-message login-error" role="alert">{error}</div>}
          {success && <div className="login-message login-success" role="status">{success}</div>}
          <form onSubmit={forgotMode ? handleForgotPassword : handleLogin} className="login-form" aria-busy={loading}>
            <div className="login-field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby="email-help" required />
              <p id="email-help" className="login-help">Use the email assigned to your account</p>
            </div>
            {!forgotMode && <div className="login-field">
              <label htmlFor="password">Password</label>
              <div className="login-password">
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="password-help" required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="login-visibility">
                  <img src="/images/login/640e8.svg" alt="" />
                </button>
              </div>
              <p id="password-help" className="login-help">Use 8 or more characters with a mix of letters and numbers</p>
            </div>}
            {!forgotMode && <label className="login-remember" htmlFor="remember">
              <input id="remember" type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span>Remember me</span>
            </label>}
            <button type="submit" disabled={loading} className="login-submit">
              {forgotMode ? (loading ? 'Sending...' : 'Send reset link') : (loading ? 'Logging in...' : 'Login')}
            </button>
            <button type="button" className="login-help" onClick={() => { setForgotMode(!forgotMode); setError(''); setSuccess('') }}>
              {forgotMode ? 'Back to login' : 'Forgot password?'}
            </button>
          </form>
          {!forgotMode && <>
            <p className="login-divider">or</p>
            <button type="button" onClick={handleFacebookLogin} className="login-facebook">Login with Facebook</button>
            {onNavigateToSignup && <button type="button" className="login-help" onClick={onNavigateToSignup}>New applicant? Create an account</button>}
          </>}
        </div>
      </section>
      <div className="login-photo">
        <img src="/images/login/d69c3.webp" alt="TMJ team gathered together in their company uniforms" loading="lazy" />
      </div>
    </main>
  )
}
