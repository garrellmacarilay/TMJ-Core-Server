import { supabase } from '@/shared/config/supabase'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

export interface HrRoleValidation {
  success: boolean
  authorized: boolean
  role: string | null
  allowedRoles: string[]
  error?: string
}

/**
 * Validate that the authenticated session belongs to an HR operational role.
 * The server enforces Bearer-token authentication and performs the role
 * lookup server-side so the client cannot fake authorization.
 */
export async function validateHrRole(): Promise<HrRoleValidation> {
  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token

  if (!token) {
    return { success: false, authorized: false, role: null, allowedRoles: [], error: 'Not authenticated' }
  }

  try {
    const res = await fetch(`${API_BASE}/auth/validate-hr-role`, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    })
    const data = await res.json()
    if (!res.ok) {
      return { success: false, authorized: false, role: null, allowedRoles: [], error: data?.error || data?.message || `Request failed (${res.status})` }
    }
    return {
      success: true,
      authorized: data.authorized,
      role: data.role,
      allowedRoles: data.allowedRoles || [],
    }
  } catch (err) {
    return { success: false, authorized: false, role: null, allowedRoles: [], error: 'An unexpected error occurred.' }
  }
}