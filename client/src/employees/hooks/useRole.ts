import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/shared/config/supabase'

/**
 * Resolve the authenticated user's RBAC role name (e.g. 'Employee',
 * 'HR Staff', 'HR Manager', 'Owner', 'Applicant').
 *
 * The role is stored indirectly: profiles.role_id -> roles.name. This hook
 * caches the result so App.tsx can decide which dashboard to render without
 * re-fetching on every render.
 */
export function useRole() {
  return useQuery({
    queryKey: ['user-role'],
    queryFn: async (): Promise<string | null> => {
      const { data: sessionData } = await supabase.auth.getSession()
      const userId = sessionData.session?.user.id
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