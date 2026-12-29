import { supabase } from '@/shared/config/supabase'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

/** Headers with the caller's Bearer token so server-side RBAC + RLS apply. */
async function authHeaders(): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

// ---------------------------------------------------------------------------
// US-4.6: Manage User Accounts & Roles
// ---------------------------------------------------------------------------

/** One row of the User Accounts management list. `email` comes from the
 *  auth.users join on the server; `role_name` from the roles embed. */
export interface ManagedUserAccount {
  id: string
  email: string | null
  first_name: string
  middle_name: string | null
  last_name: string
  role_id: string
  role_name: string
  status: string
  created_at: string
}

export interface RoleOption {
  id: string
  name: string
}

/** The five assignable roles (US-4.6 AC2). Matches the DB `role_name` enum. */
export const ASSIGNABLE_ROLES = ['Applicant', 'Employee', 'HR Staff', 'HR Manager', 'Owner'] as const

/** Fetch every user account with role + status (server joins auth.users). */
export async function fetchUserAccounts(): Promise<
  { success: boolean; data?: { users: ManagedUserAccount[] }; error?: string }
> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/auth/users`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Fetch the assignable roles list for the create/edit forms. */
export async function fetchRoles(): Promise<
  { success: boolean; data?: { roles: RoleOption[] }; error?: string }
> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/auth/users/roles`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Create a user account with a role assignment (US-4.6 AC1). */
export async function createUserAccount(payload: {
  email: string
  password: string
  first_name: string
  middle_name?: string | null
  last_name: string
  role_id: string
}): Promise<{ success: boolean; data?: { user_id: string }; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/auth/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Edit a user account's name and/or role (US-4.6 AC2). */
export async function updateUserAccount(
  userId: string,
  payload: {
    first_name?: string
    middle_name?: string | null
    last_name?: string
    role_id?: string
  }
): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/auth/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true }
}

/** Deactivate (soft-disable) a user account (US-4.6 AC2). */
export async function deactivateUserAccount(userId: string): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/auth/users/${encodeURIComponent(userId)}/deactivate`, {
    method: 'PATCH',
    headers,
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true }
}

/** Reactivate a previously deactivated account (US-4.6 AC2). */
export async function reactivateUserAccount(userId: string): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/auth/users/${encodeURIComponent(userId)}/reactivate`, {
    method: 'PATCH',
    headers,
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true }
}

/** Hard-delete a user account (US-4.6 AC2). Owner/HR Manager only server-side. */
export async function deleteUserAccount(userId: string): Promise<{ success: boolean; error?: string; files_pending?: number }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/auth/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers,
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, files_pending: data.files_pending }
}