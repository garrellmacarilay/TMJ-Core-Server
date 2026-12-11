import { useState, FormEvent } from 'react'
import { supabase } from '@/shared/config/supabase'
import { cn } from '@/lib/utils'

interface PasswordChangeFormProps {
  onSuccess: () => void
  onBackToLanding?: () => void
  /** 'recovery' = reached through a password-reset email link. */
  mode?: 'first-login' | 'recovery'
}

export default function PasswordChangeForm({ onSuccess, onBackToLanding, mode = 'first-login' }: PasswordChangeFormProps) {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    if (!newPassword || !confirmPassword) {
      setError('Please fill in all fields.')
      setLoading(false)
      return
    }

    // Matches the Supabase Auth password policy: 8+ characters with letters and digits.
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPassword)) {
      setError('Use 8 or more characters with a mix of letters and numbers.')
      setLoading(false)
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      setLoading(false)
      return
    }

    try {
      // First change password via Supabase Auth
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (updateError) {
        setError(updateError.message)
        setLoading(false)
        return
      }

      // Then notify backend to update password_changed_at
      const token = (await supabase.auth.getSession()).data.session?.access_token
      if (token) {
        const res = await fetch('/api/change-password', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        const data = await res.json()
        if (!res.ok) {
          setError(data.error || data.message || 'Failed to update password status')
          setLoading(false)
          return
        }
      }

      setSuccess('Password changed successfully!')
      setTimeout(() => {
        onSuccess()
      }, 1000)
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen w-screen bg-white dark:bg-zinc-950 font-sans">
      {/* Left Form Panel */}
      <div className="flex-1 flex items-center justify-center p-10 overflow-y-auto animate-fade-in">
        <div className="w-full max-w-[420px] flex flex-col">
          {/* Brand Header */}
          <div
            className="flex items-center gap-3.5 mb-12 select-none"
            onClick={onBackToLanding}
            style={{ cursor: onBackToLanding ? 'pointer' : 'default' }}
          >
            <div className="w-[46px] h-[46px] rounded-full bg-gradient-to-br from-secondary-300 to-secondary-500 border-3 border-accent-500 flex items-center justify-center shadow-sm">
              <span className="font-extrabold text-[1.05rem] text-red-600">TMJ</span>
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-[0.9rem] text-zinc-900 dark:text-white tracking-wider leading-none">TMJ MANPOWER</span>
              <span className="text-[0.72rem] text-primary font-bold tracking-widest">SERVICES</span>
            </div>
          </div>

          {/* Intro Headers */}
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-zinc-900 dark:text-white tracking-tight">{mode === 'recovery' ? 'Reset your password' : 'Set your password'}</h1>
            <p className="text-[0.95rem] text-zinc-500 dark:text-zinc-400 mt-1.5">
              {mode === 'recovery' ? 'Choose a new password for your account.' : 'This is your first login. Please create a new password.'}
            </p>
          </div>

          {/* Error / Success Banners */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 dark:bg-red-950/20 dark:border-red-900/50 dark:text-red-400 p-3 rounded-lg text-sm font-medium mb-6 animate-slide-in">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-emerald-400 p-3 rounded-lg text-sm font-medium mb-6 animate-slide-in">
              {success}
            </div>
          )}

          {/* Password Change Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-[1.4rem]">
            {/* New Password Field */}
            <div className="flex flex-col gap-1">
              <label htmlFor="newPassword" className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                New Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-11 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-[0.95rem] outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15 font-sans"
                  required
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 bg-transparent border-none cursor-pointer flex items-center justify-center p-0"
                  aria-label="Toggle password visibility"
                >
                  {showNewPassword ? (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-zinc-400 dark:text-zinc-500"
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
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-zinc-400 dark:text-zinc-500"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              <span className="text-[0.78rem] text-zinc-400 dark:text-zinc-500 mt-1">
                Use 8 or more characters with a mix of letters and numbers
              </span>
            </div>

            {/* Confirm Password Field */}
            <div className="flex flex-col gap-1">
              <label htmlFor="confirmPassword" className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                Confirm New Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-11 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-[0.95rem] outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15 font-sans"
                  required
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 bg-transparent border-none cursor-pointer flex items-center justify-center p-0"
                  aria-label="Toggle password visibility"
                >
                  {showConfirmPassword ? (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-zinc-400 dark:text-zinc-500"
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
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-zinc-400 dark:text-zinc-500"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className={cn(
                "bg-primary text-white border-none rounded-lg py-3.5 text-base font-semibold shadow-lg shadow-primary/20 hover:bg-primary-600 hover:-translate-y-[1px] hover:shadow-xl hover:shadow-primary/30 active:translate-y-0 transition-all mt-2 font-sans cursor-pointer disabled:opacity-80 disabled:cursor-not-allowed"
              )}
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* Right Visual Panel */}
      <div className="hidden md:block flex-[1.1] relative bg-[url('/src/assets/login_bg.webp')] bg-cover bg-no-repeat animate-fade-in">
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/60" />
        <div className="absolute bottom-16 left-16 text-white z-10 font-sans animate-slide-up">
          <span className="text-4xl font-extrabold block drop-shadow-md">TMJ Manpower Services</span>
          <span className="text-lg text-zinc-200 mt-2 block drop-shadow-sm font-normal">
            Reliable staffing solutions & compliance tracking
          </span>
        </div>
      </div>
    </div>
  )
}
