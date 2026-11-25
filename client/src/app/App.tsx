import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/shared/config/supabase'
import { useSession } from '@/modules/auth/hooks/useSession'
import { useRole } from '@/modules/auth/hooks/useRole'
import { useSessionTimeout } from '@/modules/auth/hooks/useSessionTimeout'
import { validateHrRole } from '@/modules/auth/api/auth.api'
import LoginForm from '@/modules/auth/components/LoginForm'
import PasswordChangeForm from '@/modules/auth/components/PasswordChangeForm'
import AccessDeniedView from '@/modules/auth/components/AccessDeniedView'
import SessionTimeoutWarning from '@/modules/auth/components/SessionTimeoutWarning'
import UserAccounts from '@/modules/auth/components/UserAccounts'
import LandingPage from '@/modules/marketing/components/LandingPage'
import Dashboard from '@/modules/analytics/components/Dashboard'
import ContractRenewals from '@/modules/analytics/components/ContractRenewals'
import ManagerDashboard from '@/modules/analytics/components/ManagerDashboard'
import OwnerAccount from '@/modules/analytics/components/OwnerAccount'
import OwnerDashboard from '@/modules/analytics/components/OwnerDashboard'
import OwnerReports from '@/modules/analytics/components/OwnerReports'
import DeploymentRecords from '@/modules/analytics/components/DeploymentRecords'
import ArchivedWorkers from '@/modules/analytics/components/ArchivedWorkers'
import ApplicationReview from '@/modules/recruitment/components/ApplicationReview'
import ApplicantApplicationForm from '@/modules/applicants/components/ApplicantApplicationForm'
import MasterList from '@/modules/employees/components/MasterList'
import WorkerDashboardView from '@/modules/employees/components/WorkerDashboardView'

type View = 'landing' | 'login' | 'contract-renewals' | 'owner-account' | 'owner-reports' | 'deployment-records' | 'archived-workers' | 'application-review' | 'master-lists' | 'user-accounts' | 'password-change'

/** Map a sidebar page label to the corresponding app view (US-3.9 adds
 *  'Master Lists', US-4.6 adds 'User Accounts'; unknown labels fall back to
 *  the landing/dashboard). */
function pageToView(page: string): View {
  switch (page) {
    case 'Deployment Records':
      return 'deployment-records'
    case 'Contract Renewals':
      return 'contract-renewals'
    case 'Archived Workers':
      return 'archived-workers'
    case 'Application Review':
      return 'application-review'
    case 'Master Lists':
      return 'master-lists'
    case 'User Accounts':
      return 'user-accounts'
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
  const userId = session?.user?.id ?? null
  const { data: userRole, isLoading: loadingRole } = useRole(userId)
  const metadataRole = session?.user?.app_metadata?.role as string | undefined
  const resolvedRole = userRole || metadataRole
  // US-4.0 AC2: server-confirmed admin privilege. null = validation pending,
  // true = the server verified the session holds an HR operational role,
  // false = the server rejected it (role revoked, profile missing, or a
  // network/auth failure). Management views stay locked until this is true.
  const [hrRoleValidated, setHrRoleValidated] = useState<boolean | null>(null)

  // Idle-timeout for the HR admin portal (US-3.0: "Session timeout and security validations").
  // Only active once the user is confirmed to hold an HR operational role.
  const isHrRole = resolvedRole ? HR_ROLES.includes(resolvedRole) : false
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
      return <DeploymentRecords user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
    }

    // TMJ-119: the dedicated Contract Renewals drill-down is exclusive to
    // the Agency Owner. The endpoint repeats this boundary server-side.
    if (view === 'contract-renewals') {
      return role === 'Owner'
        ? <ContractRenewals user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(page === 'Reports' ? 'owner-reports' : page === 'Account' ? 'owner-account' : pageToView(page))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // My Account is an Owner-only presentation of the authenticated user's
    // existing account data; it does not widen profile or authentication access.
    if (view === 'owner-account') {
      return role === 'Owner'
        ? <OwnerAccount user={session.user} onBack={() => setView('landing')} onLogout={handleLogout} onNavigate={(page) => setView(page === 'Reports' ? 'owner-reports' : page === 'Account' ? 'owner-account' : 'landing')} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // The Owner Reports screen is an Owner-only presentation. This repeats
    // the navigation boundary so a stale client-side view cannot render it
    // for HR Staff or HR Manager accounts.
    if (view === 'owner-reports') {
      return role === 'Owner'
        ? <OwnerReports user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(page === 'Reports' ? 'owner-reports' : page === 'Account' ? 'owner-account' : pageToView(page))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    if (view === 'archived-workers') {
      return role === 'HR Manager'
        ? <ArchivedWorkers user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
        : <AccessDeniedView user={session.user} onLogout={handleLogout} />
    }

    // US-3.4: HR Staff application review (approve / reject submitted applications)
    if (view === 'application-review') {
      return <ApplicationReview user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
    }

    // US-3.9: centralized Employee / Client-Factory master lists
    if (view === 'master-lists') {
      return <MasterList user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
    }

    // US-4.6: user account & role management (HR Manager / Owner; the view
    // itself shows a restriction notice for other roles)
    if (view === 'user-accounts') {
      return <UserAccounts user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page))} />
    }

    // Deployed Worker Dashboard (Employee role) - shows compliance checklist, deployment, and profile
    if (isEmployee) {
      return <WorkerDashboardView user={session.user} onLogout={handleLogout} />
    }

    // HR Staff, HR Manager, Owner - show main Dashboard (admin portal)
    if (isHrRole) {
      return (
        <>
          {role === 'Owner' ? (
            <OwnerDashboard
              user={session.user}
              onLogout={handleLogout}
              onNavigate={(page) => setView(page === 'Reports' ? 'owner-reports' : page === 'Account' ? 'owner-account' : pageToView(page))}
            />
          ) : role === 'HR Manager' ? (
            <ManagerDashboard
              user={session.user}
              onLogout={handleLogout}
              onNavigate={(page) => setView(pageToView(page))}
            />
          ) : (
            <Dashboard
              user={session.user}
              role={role!}
              onLogout={handleLogout}
              onNavigate={(page) => setView(pageToView(page))}
            />
          )}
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
