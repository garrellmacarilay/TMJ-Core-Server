import { supabase } from '@/shared/config/supabase'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

export const AVATAR_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
/** Mirrors the server limit (the server is the authority; this only saves a doomed upload). */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

/** Friendly message when a chosen file cannot be used as a profile photo, or null when it looks fine. */
export function validateAvatarFile(file: Pick<File, 'type' | 'size'>): string | null {
  if (!(AVATAR_ALLOWED_TYPES as readonly string[]).includes(file.type)) return 'Choose a JPG, PNG or WebP photo.'
  if (file.size === 0) return 'That file is empty.'
  if (file.size > AVATAR_MAX_BYTES) return 'Photos can be at most 2 MB.'
  return null
}

async function request(method: 'GET' | 'PUT' | 'DELETE', body?: FormData): Promise<string | null> {
  const token = (await supabase.auth.getSession()).data.session?.access_token
  const res = await fetch(`${API_BASE}/auth/me/avatar`, {
    method,
    // No Content-Type: the browser sets the multipart boundary itself.
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body,
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || json?.success === false) throw new Error(json?.error || `Request failed (${res.status})`)
  return (json?.data?.url as string | null | undefined) ?? null
}

/** Short-lived signed URL of the signed-in user's photo, or null when they have none. */
export const fetchAvatarUrl = () => request('GET')

/** Upload (or replace) the signed-in user's photo. Resolves with the new signed URL. */
export function uploadAvatar(file: File): Promise<string | null> {
  const form = new FormData()
  form.append('photo', file)
  return request('PUT', form)
}

/** Remove the signed-in user's photo. */
export const removeAvatar = () => request('DELETE')
