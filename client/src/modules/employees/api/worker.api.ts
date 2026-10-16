import { supabase } from '@/shared/config/supabase'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

export async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export async function authHeaders(): Promise<HeadersInit> {
  const token = await getAccessToken()
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export interface FetchDashboardResult {
  success: boolean
  data?: import('../types').WorkerDashboardData
  error?: string
}

/**
 * Fetch the authenticated worker's dashboard data.
 * The server enforces the Employee role; RLS on the underlying tables
 * restricts the worker to their own records only.
 */
export async function fetchWorkerDashboard(): Promise<FetchDashboardResult> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/worker/dashboard`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

export async function markNotificationRead(notificationId: string): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/worker/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'PATCH',
    headers,
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true }
}