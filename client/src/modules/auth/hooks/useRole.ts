import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/shared/config/supabase'

/**
 * Resolve the authenticated user's RBAC role name (e.g. 'Employee',
 * 'HR Staff', 'HR Manager', 'Owner', 'Applicant').
 *
 * The role is stored indirectly: profiles.role_id -> roles.name. This hook
 * caches the result per signed-in user so a pre-login or previous account's
 * result cannot select the dashboard for a new session.
 */
export function useRole(userId: string | null) {
  return useQuery({
    queryKey: ['user-role', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<string | null> => {
      if (!userId) return null

      const { data, error } = await supabase
        .from('profiles')
        .select('role_id, roles(name)')
        .eq('id', userId)
        .single()

      if (error || !data) return null
      return (data as any).roles?.name ?? null
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
  })
}
