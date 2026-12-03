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
import { queryClient } from './query-client'

type View = 'landing' | 'login' | 'contract-renewals' | 'my-account' | 'manager-reports' | 'owner-reports' | 'deployment-records' | 'archived-workers' | 'application-review' | 'master-lists' | 'user-accounts' | 'password-change'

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

export default function App() {
  const { session, loading: loadingSession, setSession, recovering, setRecovering } = useSession()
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
  // 'login' (or the previous account's page), and the Employee branch, which
  // only renders on 'landing', showed Access Denied to every worker.
  useEffect(() => {
    setView('landing')
  }, [userId])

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

    if (view === 'archived-workers') {
      return role === 'HR Manager'
        ? <ArchivedWorkers user={session.user} onLogout={handleLogout} onNavigate={(page) => setView(pageToView(page, role))} />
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
