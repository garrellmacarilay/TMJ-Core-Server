import type { User } from '@supabase/supabase-js'

interface AccessDeniedViewProps {
  user: User
  onLogout: () => void
}

/**
 * Rendered when an authenticated user lands on a route their role cannot
 * access (e.g. an Applicant reaching an HR-only page). Keeps the branding
 * consistent with LoginForm/PasswordChangeForm and offers a clear exit path.
 */
export default function AccessDeniedView({ user, onLogout }: AccessDeniedViewProps) {
  const displayName = user.user_metadata?.full_name || 'there'
  const firstName = displayName.split(' ')[0] || displayName

  return (
    <div className="flex min-h-screen w-screen bg-white dark:bg-zinc-950 font-sans">
      <div className="flex-1 flex items-center justify-center p-10 overflow-y-auto animate-fade-in">
        <div className="w-full max-w-[420px] flex flex-col">
          {/* Brand Header */}
          <div className="flex items-center gap-3.5 mb-12">
            <div className="w-[46px] h-[46px] rounded-full bg-gradient-to-br from-secondary-300 to-secondary-500 border-3 border-accent-500 flex items-center justify-center shadow-sm">
              <span className="font-extrabold text-[1.05rem] text-red-600">TMJ</span>
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-[0.9rem] text-zinc-900 dark:text-white tracking-wider leading-none">TMJ MANPOWER</span>
              <span className="text-[0.72rem] text-primary font-bold tracking-widest">SERVICES</span>
            </div>
          </div>

          {/* Icon + Header */}
          <div className="flex flex-col items-center text-center mb-8">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-50 border border-red-200 mb-6">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-600">
                <path d="M10.283 3.558l-7.5 8a1 1 0 0 0 0 1.26l7.5 8a1 1 0 0 0 1.26 0l7.5-8a1 1 0 0 0 0-1.26l-7.5-8a1 1 0 0 0-1.26 0z" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <h1 className="text-4xl font-bold text-zinc-900 dark:text-white tracking-tight mb-2">Access Denied</h1>
            <p className="text-[0.95rem] text-zinc-500 dark:text-zinc-400 mt-1.5">
              Hi {firstName}. Your account does not have permission to view this page.
            </p>
            <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-2 max-w-sm">
              This area is restricted to HR Staff, HR Manager, or Agency Owner roles. If you believe this is an error, please contact your system administrator.
            </p>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="bg-primary text-white border-none rounded-lg py-3.5 text-base font-semibold shadow-lg shadow-primary/20 hover:bg-primary-600 hover:-translate-y-[1px] hover:shadow-xl hover:shadow-primary/30 active:translate-y-0 transition-all font-sans cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Right Visual Panel */}
      <div className="hidden md:block flex-[1.1] relative bg-[url('/src/assets/login_bg.webp')] bg-cover bg-no-repeat animate-fade-in">
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/60" />
        <div className="absolute bottom-16 left-16 text-white z-10 font-sans animate-slide-up">
          <span className="text-4xl font-extrabold block drop-shadow-md">TMJ Manpower Services</span>
          <span className="text-lg text-zinc-200 mt-2 block drop-shadow-sm font-normal">
            Reliable staffing solutions &amp; compliance tracking
          </span>
        </div>
      </div>
    </div>
  )
}
