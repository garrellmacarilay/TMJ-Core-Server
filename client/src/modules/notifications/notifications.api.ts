import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/shared/config/supabase'

const API_BASE = import.meta.env.VITE_API_URL || '/api'
export const MY_NOTIFICATIONS_QUERY_KEY = ['my-notifications'] as const

export type NotificationType = 'Approval' | 'Decline' | 'Reminder' | 'Expiration' | 'Deployment'

export interface UserNotification {
  id: string
  title: string
  message: string
  type: NotificationType
  is_read: boolean
  created_at: string
}

export interface NotificationPage {
  data: UserNotification[]
  count: number
  unread_count: number
}

async function request<T>(path: string, method = 'GET'): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  const res = await fetch(`${API_BASE}/notifications${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.success) throw new Error(body?.error || `Request failed (${res.status})`)
  return body.data as T
}

/** The signed-in user's own notifications (server + RLS scope them to the caller). */
export function useMyNotifications(enabled = true) {
  return useQuery({
    queryKey: MY_NOTIFICATIONS_QUERY_KEY,
    queryFn: () => request<NotificationPage>('?limit=50'),
    enabled,
    staleTime: 60 * 1000,
    // New notifications reach the bell without a page reload.
    refetchInterval: 60 * 1000,
  })
}

export function useMarkMyNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request(`/${encodeURIComponent(id)}/read`, 'PATCH'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: MY_NOTIFICATIONS_QUERY_KEY }),
  })
}

export function useMarkAllMyNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => request<{ updated: number }>('/read-all', 'PATCH'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: MY_NOTIFICATIONS_QUERY_KEY }),
  })
}
