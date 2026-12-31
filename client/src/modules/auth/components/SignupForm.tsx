import { useState, FormEvent } from 'react'
import { supabase } from '@/shared/config/supabase'
import './LoginForm.css'

// Same rule as PERSON_NAME in server/src/shared/utils/validation.ts (SCRUM-28). Applicants cannot
// edit their name later, so a name the server would refuse must be caught here.
const NAME_PATTERN = "\\s*[\\p{L}\\p{M}][\\p{L}\\p{M} \\u00a0.'’\\-]*"
const NAME_HINT = 'Names may contain only letters, spaces, periods, apostrophes and hyphens.'

interface SignupFormProps {
  onNavigateToLogin: () => void
  onBackToLanding: () => void
}

// US 1.0: same strength rule the login form's help text describes.
const STRONG_PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/

/**
 * US 1.0 applicant signup (email and password). The database trigger
 * `handle_new_user` (TMJ-121) gives every new account the Applicant role and
 * ignores any role in the metadata, so this form only sends names.
 */
export default function SignupForm({ onNavigateToLogin, onBackToLanding }: SignupFormProps) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!firstName.trim() || !lastName.trim()) return setError('Enter your first and last name.')
    if (!STRONG_PASSWORD.test(password)) return setError('Use 8 or more characters with a mix of letters and numbers.')
    if (password !== confirmPassword) return setError('Passwords do not match.')

    setLoading(true)
    try {
      const { error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { first_name: firstName.trim(), last_name: lastName.trim() },
        },
      })
      // RA 10173: an email that already has an account gets the same reply as
      // a new one, so the form cannot reveal who is registered (as TMJ-012).
      if (authError && authError.code !== 'user_already_exists') {
        setError(authError.message)
      } else {
        setSuccess('Check your email for a link to verify your account, then log in.')
        setPassword('')
        setConfirmPassword('')
      }
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="signup-title">
        <div className="login-content">
          <button type="button" className="login-brand" onClick={onBackToLanding} aria-label="Back to TMJ Manpower Services home">
            <img src="/images/login/35bc1.png" width="90" height="90" alt="TMJ Manpower Services" />
          </button>
          <button type="button" className="login-help login-back" onClick={onBackToLanding}><span aria-hidden="true">← </span>Back to home</button>
          <div className="login-heading">
            <h1 id="signup-title">Create your account</h1>
            <p>Sign up to start your application with TMJ</p>
          </div>
          {error && <div className="login-message login-error" role="alert">{error}</div>}
          {success && <div className="login-message login-success" role="status">{success}</div>}
          <form onSubmit={handleSignup} className="login-form" aria-busy={loading}>
            <div className="login-name-row">
              <div className="login-field">
                <label htmlFor="first-name">First name</label>
                <input id="first-name" name="first-name" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} pattern={NAME_PATTERN} title={NAME_HINT} required />
              </div>
              <div className="login-field">
                <label htmlFor="last-name">Last name</label>
                <input id="last-name" name="last-name" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} pattern={NAME_PATTERN} title={NAME_HINT} required />
              </div>
            </div>
            <div className="login-field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="login-field">
              <label htmlFor="password">Password</label>
              <div className="login-password">
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="password-help" required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="login-visibility">
                  <img src="/images/login/640e8.svg" alt="" />
                </button>
              </div>
              <p id="password-help" className="login-help">Use 8 or more characters with a mix of letters and numbers</p>
            </div>
            <div className="login-field">
              <label htmlFor="confirm-password">Confirm password</label>
              <input id="confirm-password" name="confirm-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </div>
            <button type="submit" disabled={loading} className="login-submit">{loading ? 'Creating account...' : 'Sign Up'}</button>
            <button type="button" className="login-help" onClick={onNavigateToLogin}>Already have an account? Log in</button>
          </form>
        </div>
      </section>
      <div className="login-photo">
        <img src="/images/login/d69c3.webp" alt="TMJ team gathered together in their company uniforms" loading="lazy" />
      </div>
    </main>
  )
}
