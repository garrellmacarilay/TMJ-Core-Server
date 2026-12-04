import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAvatarUrl, removeAvatar, uploadAvatar } from '../api/avatar.api'

/** Keyed by user so one account's photo can never be shown to the next account in the same tab. */
export const avatarQueryKey = (userId: string) => ['my-avatar', userId] as const

/**
 * The signed-in user's photo URL, or null for "use the default avatar". The URL is a short-lived signed link,
 * so it is refreshed when the window regains focus; a failed lookup just means the default avatar.
 */
export function useAvatarUrl(userId: string) {
  return useQuery({
    queryKey: avatarQueryKey(userId),
    queryFn: fetchAvatarUrl,
    staleTime: 4 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: false,
  })
}

/** Upload or replace the photo; every place showing it updates immediately from the shared cache. */
export function useUploadAvatar(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => uploadAvatar(file),
    onSuccess: (url) => queryClient.setQueryData(avatarQueryKey(userId), url),
  })
}

export function useRemoveAvatar(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => removeAvatar(),
    onSuccess: () => queryClient.setQueryData(avatarQueryKey(userId), null),
  })
}
