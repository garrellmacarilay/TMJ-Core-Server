import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables')
}

const REMEMBER_KEY = 'tmj-remember-me'

/** "Remember me" on the login form: keep the session across browser restarts. */
export function setRememberMe(remember: boolean) {
  if (remember) localStorage.setItem(REMEMBER_KEY, '1')
  else localStorage.removeItem(REMEMBER_KEY)
}

// Without "Remember me" the session lives in sessionStorage and ends when the
// browser closes; with it, in localStorage. Reads check both so an existing
// session is still found; writes keep only one copy.
const sessionStorageChoice = {
  getItem: (key: string) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
  setItem: (key: string, value: string) => {
    const keep = localStorage.getItem(REMEMBER_KEY) ? localStorage : sessionStorage
    const drop = keep === localStorage ? sessionStorage : localStorage
    drop.removeItem(key)
    keep.setItem(key, value)
  },
  removeItem: (key: string) => {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  },
}

// The landing page decides whether to load this module from the stored "sb-…-auth-token" key and auth redirects in
// the URL (modules/auth/sessionHint.ts). Setting storageKey, userStorage or flowType here means updating that hint too.
export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '', {
  auth: { storage: sessionStorageChoice },
})
