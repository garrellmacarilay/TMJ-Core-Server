import { lazy, Suspense, useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '@/shared/config/supabase'
import { useSession } from '@/modules/auth/hooks/useSession'
import { useRole } from '@/modules/auth/hooks/useRole'
import { validateHrRole } from '@/modules/auth/api/auth.api'
import { authRedirectError } from '@/modules/auth/sessionHint'
import IdleSessionGuard from '@/modules/auth/components/IdleSessionGuard'
import { queryClient } from './query-client'
// The landing page is the public entry and holds the LCP image, so it ships in the main bundle:
// lazy-loading it added a whole extra round trip before the hero could start downloading.
import LandingPage from '@/modules/marketing/components/LandingPage'

// Each screen is its own chunk so a visitor only downloads the code for the page they open
// (the landing page no longer ships the dashboards, charts and spreadsheet tools).
const LoginForm = lazy(() => import('@/modules/auth/components/LoginForm'))
const SignupForm = lazy(() => import('@/modules/auth/components/SignupForm'))
const PasswordChangeForm = lazy(() => import('@/modules/auth/components/PasswordChangeForm'))
const AccessDeniedView = lazy(() => import('@/modules/auth/components/AccessDeniedView'))
const UserAccounts = lazy(() => import('@/modules/auth/components/UserAccounts'))
const Dashboard = lazy(() => import('@/modules/analytics/components/Dashboard'))
const ContractRenewals = lazy(() => import('@/modules/analytics/components/ContractRenewals'))
const ManagerDashboard = lazy(() => import('@/modules/analytics/components/ManagerDashboard'))
const OwnerAccount = lazy(() => import('@/modules/analytics/components/OwnerAccount'))
const OwnerDashboard = lazy(() => import('@/modules/analytics/components/OwnerDashboard'))
const OwnerReports = lazy(() => import('@/modules/analytics/components/OwnerReports'))
const DeploymentRecords = lazy(() => import('@/modules/analytics/components/DeploymentRecords'))
const ArchivedWorkers = lazy(() => import('@/modules/analytics/components/ArchivedWorkers'))
const ApplicationReview = lazy(() => import('@/modules/recruitment/components/ApplicationReview'))
const ApplicantApplicationForm = lazy(() => import('@/modules/applicants/components/ApplicantApplicationForm'))
const MasterList = lazy(() => import('@/modules/employees/components/MasterList'))
const Factories = lazy(() => import('@/modules/employees/components/Factories'))
const WorkerDashboardView = lazy(() => import('@/modules/employees/components/WorkerDashboardView'))

type View = 'landing' | 'contract-renewals' | 'my-account' | 'manager-reports' | 'owner-reports' | 'deployment-records' | 'archived-workers' | 'application-review' | 'master-lists' | 'factories' | 'user-accounts' | 'password-change'

/** Map role-owned sidebar labels to their app views; unknown labels fall back
 *  to the role dashboard. */
function pageToView(page: string, role?: string): View {
  switch (page) {
    case 'Dashboard':
      return 'landing'
    case 'Records':
    case 'Deployment Records':
      return 'deployment-records'
    case 'Contract Renewals':
      return 'contract-renewals'
    case 'Archived Workers':
      return 'archived-workers'
    case 'Applicants':
    case 'Application Review':
      return 'application-review'
    case 'Client Factories':
    case 'Master List of Positions':
    case 'Master Lists':
      return 'master-lists'
    case 'Factories':
      return 'factories'
    case 'User Accounts':
      return 'user-accounts'
    case 'Account':
    case 'My Account':
      return 'my-account'
    case 'Reports':
      return role === 'Owner' ? 'owner-reports' : role === 'HR Manager' ? 'manager-reports' : 'landing'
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

// The idle guard sits beside the app so every role's screen is covered (TMJ-013).
export default function App() {
  return (
    <>
      <Suspense fallback={<PageFallback />}>
        <AppContent />
      </Suspense>
      <IdleSessionGuard />
    </>
  )
}

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center font-sans bg-white dark:bg-zinc-950">
      <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">Loading…</p>
    </div>
  )
}

function AppContent() {
  const { session, loading: loadingSession, setSession, recovering, setRecovering } = useSession()
  const [view, setView] = useState<View>('landing')
  const { pathname, hash, search } = useLocation()
  // Failed Facebook and email-link redirects land on '/' with the error in the URL; navigating anywhere clears it.
  const redirectError = authRedirectError({ hash, search })
  const navigate = useNavigate()
  const [needsPasswordChange, setNeedsPasswordChange] = useState(false)
  const userId = session?.user?.id ?? null
  const { data: userRole, isLoading: loadingRole } = useRole(userId)
  const metadataRole = session?.user?.app_metadata?.role as string | undefined
  const resolvedRole = userRole || metadataRole
  // US-4.0 AC2: server-confirmed admin privilege. null = validation pending,
  // true = the server verified the session holds an HR operational role,
  // false = the server rejected it (role revoked, profile missing, or a
  // network/auth failure). Management views stay locked until this is true.
  const [hrRoleValidated, setHrRoleValidated] = useState<boolean | null>(null)

  const isHrRole = resolvedRole ? HR_ROLES.includes(resolvedRole) : false

  // A session that ends (logout or idle expiry) must not leave a pending
  // forced password change for the next account in this tab.
  useEffect(() => {
    if (!session) setNeedsPasswordChange(false)
  }, [session])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    // Drop the signed-out account's cached records (RA 10173): the next
    // account in this tab must not see them.
    queryClient.clear()
    setView('landing')
    setNeedsPasswordChange(false)
  }

  const checkPasswordChangeRequired = async () => {
    if (!session) return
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
    }
  }

  // US-4.0: validate admin privileges server-side after login. The client's
  // useRole() lookup is advisory only — the authoritative privilege check is
  // GET /api/auth/validate-hr-role, which verifies the Bearer session against
  // the profiles table and records the login-session audit row (AC2 + AC3).
  const validateAdminPrivileges = async (): Promise<boolean> => {
    const validation = await validateHrRole()
    const authorized = validation.success && validation.authorized
    if (!authorized) {
      console.warn('[auth] server-side HR role validation failed:', validation.error)
    }
    setHrRoleValidated(authorized)
    return authorized
  }

  // A new sign-in starts on the role's dashboard. Without this the view stays
  // the sign-in screen (or the previous account's page), and the Employee branch, which
  // only renders on 'landing', showed Access Denied to every worker.
  useEffect(() => {
    setView('landing')
  }, [userId])

  // Signed-in users always sit at '/': signing in from /login or /signup, or
  // pressing Back to one of them, returns there, so logout lands on the landing page.
  useEffect(() => {
    if (userId && pathname !== '/') navigate('/', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, pathname])

  // Already signed in: drop a failed redirect's error so it does not reappear after logout.
  useEffect(() => {
    if (session && redirectError) navigate('/', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, redirectError])

  // Check password change requirement when session is established
  useEffect(() => {
    if (session && !loadingSession) {
      checkPasswordChangeRequired()
    }
  }, [session, loadingSession])

  // US-4.0: run the server-side privilege validation once per login — not per
  // token refresh. The session object reference changes on every Supabase
  // refresh (hourly), so the guard below keys on user identity and the
  // auditedUserRef prevents re-auditing the same login.
  const auditedUserRef = useRef<string | null>(null)
  useEffect(() => {
    if (!session || loadingSession || !userRole) {
      auditedUserRef.current = null
      setHrRoleValidated(null)
      return
    }
    if (!HR_ROLES.includes(userRole)) {
      auditedUserRef.current = null
      setHrRoleValidated(false)
      return
    }
    // Only validate/audit when this user has not been validated in this
    // mount — token refreshes keep the same user id and skip the call.
    if (auditedUserRef.current === userId) return
    auditedUserRef.current = userId
    setHrRoleValidated(null)
    validateAdminPrivileges()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, loadingSession, userRole, userId])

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

  // TMJ-012: opened from a password-reset email; set a new password first.
  if (session && recovering) {
    return (
      <PasswordChangeForm
        mode="recovery"
        onSuccess={() => {
          setRecovering(false)
          handlePasswordChanged()
        }}
        onBackToLanding={() => setView('landing')}
      />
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
    if (loadingRole && !resolvedRole) {
      return (
        <div className="flex min-h-screen items-center justify-center font-sans bg-white dark:bg-zinc-950">
          <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">Loading account access…</p>
        </div>
      )
    }

    const role = resolvedRole
    const isEmployee = role === 'Employee'

    // US-4.0: hold every management view behind the server-confirmed
    // privilege check. This gate sits above the sub-view renders so the
    // Deployment Records / Application Review / Master List / User Accounts
    // screens cannot bypass it. While validation is pending no management
    // view is unlocked; a server-side rejection falls through to
    // AccessDeniedView so a stale/revoked role never reaches management
    // screens.
    if (isHrRole && hrRoleValidated === null) {
      return (
        <div className="flex min-h-screen items-center justify-center font-sans bg-white dark:bg-zinc-950">
          <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">Validating admin privileges...</p>
        </div>
      )
    }
    if (isHrRole && hrRoleValidated === false) {
      return <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // Applicants enter their own Online Application Portal. Server ownership
    // checks and RLS remain authoritative for profile, upload, and submission
    // mutations; this client branch only selects the role-appropriate view.
    if (role === 'Applicant') {
      return <ApplicantApplicationForm user={session.user} onLogout={handleLogout} />
    }

    if (view === 'deployment-records') {
      return role === 'HR Staff' || role === 'HR Manager'
        ? <DeploymentRecords user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // TMJ-121 matrix (Gar, 2026-11-30): Contract Renewals is read-only for
    // every contracts:view role. The endpoint enforces the same boundary.
    if (view === 'contract-renewals') {
      return role === 'Owner' || role === 'HR Manager' || role === 'HR Staff'
        ? <ContractRenewals role={role} user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // TMJ-120: My Account is shared by every authenticated non-Applicant role.
    if (view === 'my-account') {
      return isHrRole || isEmployee
        ? <OwnerAccount user={session.user} role={role as 'Employee' | 'HR Manager' | 'HR Staff' | 'Owner'} onBack={() => setView('landing')} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // The Owner Reports screen is an Owner-only presentation. This repeats
    // the navigation boundary so a stale client-side view cannot render it
    // for HR Staff or HR Manager accounts.
    if (view === 'owner-reports') {
      return role === 'Owner'
        ? <OwnerReports user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    if (view === 'manager-reports') {
      return role === 'HR Manager'
        ? <OwnerReports role="HR Manager" user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // Archive and restore are held by HR Staff and HR Manager (workers:archive); the server enforces the same.
    if (view === 'archived-workers') {
      return role === 'HR Manager' || role === 'HR Staff'
        ? <ArchivedWorkers role={role} user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // US-3.4: HR Staff application review (approve / reject submitted applications)
    if (view === 'application-review') {
      return role === 'HR Staff'
        ? <ApplicationReview user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // US-3.9: centralized Employee / Client-Factory master lists
    if (view === 'master-lists') {
      return role === 'HR Staff'
        ? <MasterList user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // Factory deletion: only the HR Manager approves, rejects or deletes (catalog:approve on the server).
    if (view === 'factories') {
      return role === 'HR Manager'
        ? <Factories user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // US-4.6: user account & role management (HR Manager / Owner; the view
    // itself shows a restriction notice for other roles)
    if (view === 'user-accounts') {
      return role === 'HR Manager'
        ? <UserAccounts user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // Deployed Worker Dashboard (Employee role) - shows compliance checklist, deployment, and profile
    if (isEmployee) {
      return view === 'landing'
        ? <WorkerDashboardView user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // HR Staff, HR Manager, Owner - show main Dashboard (admin portal)
    if (isHrRole) {
      return (
        <>
          {role === 'Owner' ? (
            <OwnerDashboard
              user={session.user}
              onLogout={handleLogout}
              onNavigate={(page) => setView(pageToView(page, role))}
            />
          ) : role === 'HR Manager' ? (
            <ManagerDashboard
              user={session.user}
              onLogout={handleLogout}
              onNavigate={(page) => setView(pageToView(page, role))}
            />
          ) : (
            <Dashboard
              user={session.user}
              role={role!}
              onLogout={handleLogout}
              onNavigate={(page) => setView(pageToView(page, role))}
            />
          )}
        </>
      )
    }

    // Authenticated but not an HR role (e.g. Applicant) - explicit access denied
    return <AccessDeniedView user={session.user} onLogout={handleLogout} />
  }

  // Unauthenticated views follow the URL (SCRUM-14).
  if (pathname === '/login' || redirectError) {
    return (
      <LoginForm
        initialError={redirectError}
        onBackToLanding={() => navigate('/')}
        onNavigateToSignup={() => navigate('/signup')}
        onLoginSuccess={checkPasswordChangeRequired}
      />
    )
  }

  // US 1.0 / SCRUM-8, SCRUM-9: Sign Up and Join Our Network open applicant signup.
  if (pathname === '/signup') {
    return <SignupForm onBackToLanding={() => navigate('/')} onNavigateToLogin={() => navigate('/login')} />
  }

  return <LandingPage onNavigateToLogin={() => navigate('/login')} onNavigateToSignup={() => navigate('/signup')} />
}
