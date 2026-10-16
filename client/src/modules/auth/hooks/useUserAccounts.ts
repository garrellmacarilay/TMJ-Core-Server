import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchUserAccounts,
  fetchRoles,
  createUserAccount,
  updateUserAccount,
  deactivateUserAccount,
  reactivateUserAccount,
  deleteUserAccount,
} from '../api/userAccounts.api'

export const USER_ACCOUNTS_QUERY_KEY = ['user-accounts'] as const
export const USER_ROLES_QUERY_KEY = ['user-account-roles'] as const

/** All user-account query keys — every account mutation invalidates the list
 *  so the management table reflects the change without a manual refresh. */
function invalidateAccountQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: USER_ACCOUNTS_QUERY_KEY })
}

/** Every user account with role + status (US-4.6 AC1 list). */
export function useUserAccounts() {
  return useQuery({
    queryKey: USER_ACCOUNTS_QUERY_KEY,
    queryFn: async () => {
      const result = await fetchUserAccounts()
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load user accounts')
      }
      return result.data.users
    },
    staleTime: 30 * 1000,
  })
}

/** Assignable roles for the create/edit forms (US-4.6 AC2). */
export function useUserRoles() {
  return useQuery({
    queryKey: USER_ROLES_QUERY_KEY,
    queryFn: async () => {
      const result = await fetchRoles()
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load roles')
      }
      return result.data.roles
    },
    staleTime: 5 * 60 * 1000,
  })
}

/** Create a user account with role assignment (US-4.6 AC1). */
export function useCreateUserAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createUserAccount,
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}

/** Edit a user account's name/role (US-4.6 AC2). */
export function useUpdateUserAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: Parameters<typeof updateUserAccount>[1] }) =>
      updateUserAccount(userId, payload),
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}

/** Deactivate (soft-disable) a user account (US-4.6 AC2). */
export function useDeactivateUserAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deactivateUserAccount,
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}

/** Reactivate a previously deactivated account (US-4.6 AC2). */
export function useReactivateUserAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: reactivateUserAccount,
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}

/** Hard-delete a user account (US-4.6 AC2). */
export function useDeleteUserAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteUserAccount,
    onSuccess: () => invalidateAccountQueries(queryClient),
  })
}