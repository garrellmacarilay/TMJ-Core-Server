import { supabase } from '../../config/supabase'

/**
 * Call a Supabase RPC function with the caller's access token so RLS
 * policies evaluate as the caller. Returns the JSONB result.
 */
export async function callSubmitApplication(token: string, payload: Record<string, any>): Promise<Record<string, any>> {
  const { createClient } = await import('@supabase/supabase-js')
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables')
  }
  const client = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data, error } = await client.rpc('submit_application', { p_payload: payload })
  if (error) {
    throw new Error(error.message)
  }
  return (data ?? {}) as Record<string, any>
}

export async function callRpc<T>(token: string, fnName: string, params: Record<string, any>): Promise<T | null> {
  const { createClient } = await import('@supabase/supabase-js')
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables')
  }
  const client = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data, error } = await client.rpc(fnName, params)
  if (error) {
    throw new Error(error.message)
  }
  return data as T | null
}