import { useState, FormEvent } from 'react'
import { supabase } from '../../../shared/config/supabase'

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
    <div className="login-container">
      {/* Left Form Panel */}
      <div className="login-form-panel">
        <div className="login-form-wrapper">
          {/* Brand Header */}
          <div 
            className="login-brand-header" 
            onClick={onBackToLanding} 
            style={{ cursor: onBackToLanding ? 'pointer' : 'default' }}
          >
            <div className="login-logo-circle">
              <span className="login-logo-text-inside">TMJ</span>
            </div>
            <div className="login-brand-text-container">
              <span className="login-brand-title">TMJ MANPOWER</span>
              <span className="login-brand-subtitle">SERVICES</span>
            </div>
          </div>

          {/* Intro Headers */}
          <div className="login-intro-container">
            <h1 className="login-main-title">Welcome back!</h1>
            <p className="login-sub-text">We are happy to see you again</p>
          </div>

          {/* Error / Success Banners */}
          {error && <div className="login-error-alert">{error}</div>}
          {success && <div className="login-success-alert">{success}</div>}

          {/* Login Form */}
          <form onSubmit={handleLogin} className="login-form">
            {/* Email Field */}
            <div className="login-input-group">
              <label htmlFor="email" className="login-label">
                Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="login-input"
                required
              />
              <span className="login-helper-text">
                We'll send a verification link to this address
              </span>
            </div>

            {/* Password Field */}
            <div className="login-input-group">
              <label htmlFor="password" className="login-label">
                Password
              </label>
              <div className="login-password-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="login-password-input"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="login-eye-button"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#666"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#666"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              <span className="login-helper-text">
                Use 8 or more characters with a mix of letters and numbers
              </span>
            </div>

            {/* Remember Me */}
            <div className="login-remember-me-group">
              <input
                id="remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="login-checkbox"
              />
              <label htmlFor="remember" className="login-checkbox-label">
                Remember me
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="login-submit-button"
              style={{
                opacity: loading ? 0.8 : 1,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          {/* Divider */}
          <div className="login-divider-container">
            <div className="login-divider-line" />
            <span className="login-divider-text">or</span>
            <div className="login-divider-line" />
          </div>

          {/* Social Sign-in */}
          <button onClick={handleFacebookLogin} className="login-facebook-button">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="#1877F2"
              style={{ marginRight: '8px' }}
            >
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            Login with Facebook
          </button>
        </div>
      </div>

      {/* Right Visual Panel (Group Photo via CSS size/pos offset) */}
      <div className="login-visual-panel">
        <div className="login-overlay" />
        <div className="login-overlay-brand">
          <span className="login-overlay-title">TMJ Manpower Services</span>
          <span className="login-overlay-subtitle">
            Reliable staffing solutions & compliance tracking
          </span>
        </div>
      </div>
    </div>
  )
}
