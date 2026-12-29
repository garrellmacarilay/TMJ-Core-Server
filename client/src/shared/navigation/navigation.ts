import type { User } from '@supabase/supabase-js'

/** The four portal roles that render the shared sidebar. Applicants use their own application portal. */
export type PortalRole = 'Owner' | 'HR Manager' | 'HR Staff' | 'Employee'

export type NavIconName = 'dashboard' | 'records' | 'applicants' | 'accounts' | 'reports' | 'factories'

export interface NavItem {
  label: string
  icon: NavIconName
}

/**
 * Fixed, ordered primary navigation per role. This is the single source of truth for every page that
 * shows the sidebar, so a role sees the same items in the same order everywhere. Child pages (Contract
 * Renewals, Archived Workers, Master Lists, worker detail) keep their parent item active instead of
 * adding one. Access is still enforced by the server and by the route guards in App.tsx; this list only
 * decides what is shown.
 */
export const ROLE_NAVIGATION: Record<PortalRole, readonly NavItem[]> = {
  Owner: [
    { label: 'Dashboard', icon: 'dashboard' },
    { label: 'Reports', icon: 'reports' },
  ],
  'HR Manager': [
    { label: 'Dashboard', icon: 'dashboard' },
    { label: 'Deployment Records', icon: 'records' },
    { label: 'Factories', icon: 'factories' },
    { label: 'User Accounts', icon: 'accounts' },
    { label: 'Reports', icon: 'reports' },
  ],
  'HR Staff': [
    { label: 'Dashboard', icon: 'dashboard' },
    { label: 'Records', icon: 'records' },
    { label: 'Applicants', icon: 'applicants' },
  ],
  Employee: [
    { label: 'Dashboard', icon: 'dashboard' },
  ],
}

export const ROLE_LABEL: Record<PortalRole, string> = {
  Owner: 'Agency Owner',
  'HR Manager': 'HR Manager',
  'HR Staff': 'HR Staff',
  Employee: 'Deployed Worker',
}

/** Accessible name of each role's navigation landmark. */
export const ROLE_NAV_ARIA_LABEL: Record<PortalRole, string> = {
  Owner: 'Owner navigation',
  'HR Manager': 'Admin navigation',
  'HR Staff': 'Staff navigation',
  Employee: 'Worker navigation',
}

/** Name shown next to the avatar: the e-mail name for the seeded demo accounts, otherwise the profile name. */
export function sidebarDisplayName(user: Pick<User, 'email' | 'user_metadata'>, role: PortalRole): string {
  if (user.email?.endsWith('@tmj-demo.com')) return user.email.split('@')[0]
  return String(user.user_metadata?.full_name || ROLE_LABEL[role])
}
