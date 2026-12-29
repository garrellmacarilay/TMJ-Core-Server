// Decides, without loading Supabase, whether a page load might belong to a signed-in user.
// A wrong "no" only shows the public landing page until the visitor clicks Login, which then
// loads Supabase and finds the session; it never grants access. The server stays authoritative.

type KeyedStorage = Pick<Storage, 'length' | 'key'>

/** supabase-js stores the session as "sb-<project>-auth-token" (plus "-code-verifier" during PKCE). */
export function isSupabaseAuthKey(key: string | null): boolean {
  return key !== null && /^sb-.+-auth-token/.test(key)
}

// Password-reset, email-confirmation and OAuth links return to the site with tokens, a code or an error.
const AUTH_REDIRECT = /[#?&](access_token|refresh_token|code|token_hash|error|error_code|error_description)=/

/**
 * The message for a failed OAuth or email-link redirect, or '' when the URL carries no error. As in supabase-js, the
 * query wins over the hash. Anyone can craft such a link, so the URL only selects a fixed message; its text is never shown.
 */
export function authRedirectError(url: { hash: string; search: string }): string {
  const query = new URLSearchParams(url.search)
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
  const read = (key: string) => query.get(key) ?? hash.get(key) ?? ''
  const error = read('error')
  const code = read('error_code')
  const description = read('error_description')

  if (!error && !code && !description) return ''
  if (code === 'otp_expired') return 'This email link has expired or was already used. If you were confirming your account, try logging in. To reset your password, request a new link.'
  if (code === 'provider_email_needs_verification') return 'Check your email to confirm your address, then log in.'
  if (/email from external provider/i.test(description)) {
    return 'Facebook did not share an email address. Add a confirmed email to your Facebook account and allow access to it, or sign up with your email instead.'
  }
  if (error === 'access_denied') return 'Login was cancelled or not allowed. Please try again.'
  return 'Login did not finish. Please try again, or use your email and password.'
}

/** shared/config/supabase.ts keeps the session in localStorage or sessionStorage, so check both. */
export function mightHaveSession(storages: KeyedStorage[], url: { hash: string; search: string }): boolean {
  if (AUTH_REDIRECT.test(url.search) || AUTH_REDIRECT.test(url.hash)) return true
  return storages.some((storage) => {
    for (let i = 0; i < storage.length; i++) if (isSupabaseAuthKey(storage.key(i))) return true
    return false
  })
}
