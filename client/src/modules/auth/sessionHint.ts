// Decides, without loading Supabase, whether a page load might belong to a signed-in user.
// A wrong "no" only shows the public landing page until the visitor clicks Login, which then
// loads Supabase and finds the session; it never grants access. The server stays authoritative.

type KeyedStorage = Pick<Storage, 'length' | 'key'>

/** supabase-js stores the session as "sb-<project>-auth-token" (plus "-code-verifier" during PKCE). */
export function isSupabaseAuthKey(key: string | null): boolean {
  return key !== null && /^sb-.+-auth-token/.test(key)
}

// Password-reset, email-confirmation and OAuth links return to the site with tokens, a code or an error.
const AUTH_REDIRECT = /[#?&](access_token|refresh_token|code|token_hash|error|error_description)=/

/** shared/config/supabase.ts keeps the session in localStorage or sessionStorage, so check both. */
export function mightHaveSession(storages: KeyedStorage[], url: { hash: string; search: string }): boolean {
  if (AUTH_REDIRECT.test(url.search) || AUTH_REDIRECT.test(url.hash)) return true
  return storages.some((storage) => {
    for (let i = 0; i < storage.length; i++) if (isSupabaseAuthKey(storage.key(i))) return true
    return false
  })
}
