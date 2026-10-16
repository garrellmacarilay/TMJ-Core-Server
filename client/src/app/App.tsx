import { useState, useEffect } from 'react'
import { supabase } from '@/shared/config/supabase'
import { useSession } from '@/modules/auth/hooks/useSession'
import { useRole } from '@/employees/hooks/useRole'
import { useSessionTimeout } from '@/modules/auth/hooks/useSessionTimeout'
import LoginForm from '@/modules/auth/components/LoginForm'
import PasswordChangeForm from '@/modules/auth/components/PasswordChangeForm'
import AccessDeniedView from '@/modules/auth/components/AccessDeniedView'
import SessionTimeoutWarning from '@/modules/auth/components/SessionTimeoutWarning'
import LandingPage from '@/modules/marketing/components/LandingPage'
import Dashboard from '@/modules/analytics/components/Dashboard'
import DeploymentRecords from '@/modules/analytics/components/DeploymentRecords'
import ApplicationReview from '@/modules/recruitment/components/ApplicationReview'
import MasterList from '@/modules/employees/components/MasterList'
import WorkerDashboardView from '@/modules/employees/components/WorkerDashboardView'

type View = 'landing' | 'login' | 'deployment-records' | 'application-review' | 'master-lists' | 'password-change'

/** Map a sidebar page label to the corresponding app view (US-3.9 adds
 *  'Master Lists'; unknown labels fall back to the landing/dashboard). */
function pageToView(page: string): View {
  switch (page) {
    case 'Deployment Records':
      return 'deployment-records'
    case 'Application Review':
      return 'application-review'
    case 'Master Lists':
      return 'master-lists'
    default:
      return 'landing'
  }
}

/**
 * Roles permitted to operate the HR / admin portal.
 * HR Staff, HR Manager, and Owner share the administrative workspace; each
 * role's finer-grained permissions are enforced at the individual-feature
 * level (user-account management, compliance monitoring, etc.).
 */
const HR_ROLES = ['HR Staff', 'HR Manager', 'Owner']

export default function App() {
  const { session, loading: loadingSession, setSession } = useSession()
  const [view, setView] = useState<View>('landing')
  const [needsPasswordChange, setNeedsPasswordChange] = useState(false)
  const [checkingPassword, setCheckingPassword] = useState(false)
  const { data: userRole } = useRole()

  // Idle-timeout for the HR admin portal (US-3.0: "Session timeout and security validations").
  // Only active once the user is confirmed to hold an HR operational role.
  const isHrRole = userRole ? HR_ROLES.includes(userRole) : false
  const { showWarning, warningRemainingMs, staySignedIn } = useSessionTimeout(
    Boolean(session && isHrRole),
    () => setView('landing')
  )

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setView('landing')
    setNeedsPasswordChange(false)
  }

  const checkPasswordChangeRequired = async () => {
    if (!session) return
    setCheckingPassword(true)
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token
      if (token) {
        const res = await fetch('/api/password-change-required', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const data = await res.json()
        if (res.ok && data.needsPasswordChange) {
          setNeedsPasswordChange(true)
          setView('password-change')
        }
      }
    } catch (err) {
      console.error('Failed to check password change status:', err)
    } finally {
      setCheckingPassword(false)
    }
  }

  // Check password change requirement when session is established
  useEffect(() => {
    if (session && !loadingSession) {
      checkPasswordChangeRequired()
    }
  }, [session, loadingSession])

  const handlePasswordChanged = () => {
    setNeedsPasswordChange(false)
    // Refresh session to get updated password_changed_at
    supabase.auth.getSession().then(({ data: { session: newSession } }) => {
      if (newSession) {
        setSession(newSession)
      }
    })
    // Navigate to dashboard based on role - for now go to Dashboard
    setView('landing')
  }

  if (loadingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans bg-white dark:bg-zinc-950">
        <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">Loading session...</p>
      </div>
    )
  }

  // Show password change form if needed
  if (session && needsPasswordChange) {
    return (
      <PasswordChangeForm
        onSuccess={handlePasswordChanged}
        onBackToLanding={() => setView('landing')}
      />
    )
  }

  // If user is authenticated, direct them to role-appropriate dashboard
  if (session) {
    const role = userRole || (session?.user?.app_metadata?.role as string | undefined) as string
    const isEmployee = role === 'Employee'

    if (view === 'deployment-records') {
      return <DeploymentRecords user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
    }

    // US-3.4: HR Staff application review (approve / reject submitted applications)
    if (view === 'application-review') {
      return <ApplicationReview user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
    }

    // US-3.9: centralized Employee / Client-Factory master lists
    if (view === 'master-lists') {
      return <MasterList user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
    }

    // Deployed Worker Dashboard (Employee role) - shows compliance checklist, deployment, and profile
    if (isEmployee) {
      return <WorkerDashboardView user={session.user} onLogout={handleLogout} />
    }

    // HR Staff, HR Manager, Owner - show main Dashboard (admin portal)
    if (isHrRole) {
      return (
        <>
          <Dashboard
            user={session.user}
            onLogout={handleLogout}
            onNavigate={(page) => setView(pageToView(page))}
          />
          <SessionTimeoutWarning
            open={showWarning}
            remainingMs={warningRemainingMs}
            onStaySignedIn={staySignedIn}
            onSignOut={() => setView('landing')}
          />
        </>
      )
    }

    // Authenticated but not an HR role (e.g. Applicant) - explicit access denied
    return <AccessDeniedView user={session.user} onLogout={handleLogout} />
  }

  // Unauthenticated views
  if (view === 'landing') {
    return <LandingPage onNavigateToLogin={() => setView('login')} />
  }

  return (
    <LoginForm
      onBackToLanding={() => setView('landing')}
      onLoginSuccess={checkPasswordChangeRequired}
    />
  )
}
