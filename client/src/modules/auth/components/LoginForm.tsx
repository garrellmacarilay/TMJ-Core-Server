import { useState, FormEvent } from 'react'
import { supabase } from '@/shared/config/supabase'
import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'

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
  const { theme } = useTheme() // Required by rule 8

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
            <h1 className="text-4xl font-bold text-zinc-900 dark:text-white tracking-tight">Welcome back!</h1>
            <p className="text-[0.95rem] text-zinc-500 dark:text-zinc-400 mt-1.5">We are happy to see you again</p>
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

          {/* Login Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-[1.4rem]">
            {/* Email Field */}
            <div className="flex flex-col gap-1">
              <label htmlFor="email" className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="px-4 py-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-[0.95rem] outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15 font-sans"
                required
              />
              <span className="text-[0.78rem] text-zinc-400 dark:text-zinc-500 mt-1">
                We'll send a verification link to this address
              </span>
            </div>

            {/* Password Field */}
            <div className="flex flex-col gap-1">
              <label htmlFor="password" className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-11 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-[0.95rem] outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15 font-sans"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 bg-transparent border-none cursor-pointer flex items-center justify-center p-0"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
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

            {/* Remember Me */}
            <div className="flex items-center gap-2 mt-1">
              <input
                id="remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-zinc-300 dark:border-zinc-700 cursor-pointer accent-primary"
              />
              <label htmlFor="remember" className="text-sm text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                Remember me
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className={cn(
                "bg-primary text-white border-none rounded-lg py-3.5 text-base font-semibold shadow-lg shadow-primary/20 hover:bg-primary-600 hover:-translate-y-[1px] hover:shadow-xl hover:shadow-primary/30 active:translate-y-0 transition-all mt-2 font-sans cursor-pointer disabled:opacity-80 disabled:cursor-not-allowed"
              )}
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center my-7">
            <div className="flex-1 h-[1px] bg-zinc-200 dark:bg-zinc-800" />
            <span className="px-4 text-xs text-zinc-400 dark:text-zinc-500 lowercase font-medium">or</span>
            <div className="flex-1 h-[1px] bg-zinc-200 dark:bg-zinc-800" />
          </div>

          {/* Social Sign-in */}
          <button 
            onClick={handleFacebookLogin} 
            className="flex items-center justify-center bg-white dark:bg-zinc-900 text-primary border border-primary dark:border-primary rounded-lg py-3 text-[0.95rem] font-semibold cursor-pointer hover:bg-primary/5 dark:hover:bg-primary/10 transition-all font-sans w-full"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="#1877F2"
              className="mr-2"
            >
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            Login with Facebook
          </button>
        </div>
      </div>

      {/* Right Visual Panel */}
      <div className="hidden md:block flex-[1.1] relative bg-[url('/src/assets/login_bg.png')] bg-cover bg-no-repeat animate-fade-in">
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
