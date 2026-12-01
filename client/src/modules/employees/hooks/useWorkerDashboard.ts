import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchWorkerDashboard, markNotificationRead } from '../api/worker.api'
import type { WorkerDashboardData } from '../types'

export const WORKER_DASHBOARD_QUERY_KEY = ['worker-dashboard'] as const

/**
 * Fetch the authenticated worker's own records and deployment status.
 *
 * The endpoint enforces the Employee role server-side, and RLS on the
 * underlying tables restricts the worker to their own data only. The query
 * is scoped to the current user's session — it will not resolve until a
 * session exists, so callers should guard against `isPending`.
 */
export function useWorkerDashboard(enabled = true) {
  return useQuery({
    queryKey: WORKER_DASHBOARD_QUERY_KEY,
    enabled,
    queryFn: async (): Promise<WorkerDashboardData> => {
      const result = await fetchWorkerDashboard()
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load worker dashboard')
      }
      return result.data
    },
    staleTime: 2 * 60 * 1000,
    retry: 1,
  })
}

/**
 * Mark a notification as read. Optimistically updates the cached dashboard
 * data so the UI reflects the change without a refetch, and rolls back on
 * failure.
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (notificationId: string) => {
      await queryClient.cancelQueries({ queryKey: WORKER_DASHBOARD_QUERY_KEY })
      const previous = queryClient.getQueryData<WorkerDashboardData>(WORKER_DASHBOARD_QUERY_KEY)
      if (previous) {
        queryClient.setQueryData<WorkerDashboardData>(WORKER_DASHBOARD_QUERY_KEY, {
          ...previous,
          notifications: previous.notifications.map((n) =>
            n.id === notificationId ? { ...n, is_read: true } : n
          ),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(WORKER_DASHBOARD_QUERY_KEY, context.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: WORKER_DASHBOARD_QUERY_KEY })
    },
  })
}