import { supabase } from '../../config/supabase'
import { logAudit } from './logger'

export type AuditAction = 'Create' | 'Update' | 'Delete' | 'Login' | 'Generate'

/** Infer the client IP from an Express request (handles X-Forwarded-For). */
export function getRequestIp(req: { ip?: string; headers?: Record<string, string | string[] | undefined> }): string | undefined {
  const forwarded = req.headers?.['x-forwarded-for']
  if (Array.isArray(forwarded)) return forwarded[0] as string
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim()
  return req.ip
}

/**
 * Append a row to the `logs` audit trail.
 *
 * US-3.11 (data integrity): the audit trail is the record of every record
 * modification — it must actually land. The insert therefore runs under the
 * caller's Bearer token when one is provided (the anon-key singleton client
 * is rejected by the `logs_insert_any` RLS policy, which requires
 * `auth.role() = 'authenticated'` — verified live: anon inserts fail 42501).
 *
 * Failure policy: when `accessToken` is supplied the write is FATAL — a
 * mutation that cannot be attributed must not succeed, or the "no hard
 * deletes / every change versioned" guarantee silently erodes. The no-token
 * overload (system/CLI contexts) keeps the historical best-effort behaviour
 * because there is no user whose action could be blocked.
 */
export async function writeAuditLog(params: {
  profileId: string | null
  module: string
  action: AuditAction
  oldValues?: unknown
  newValues?: unknown
  ipAddress?: string
  /** Caller's Bearer token — routes audit writes through RLS as that user. */
  accessToken?: string
}): Promise<void> {
  // If no explicit IP was provided, leave it null — the caller may be a
  // background job or CLI context where IP is not applicable.
  const row = logAudit(params)

  if (params.accessToken) {
    const { createClient } = await import('@supabase/supabase-js')
    const client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${params.accessToken}` } },
    })
    const { error } = await client.from('logs').insert(row)
    if (error) {
      throw new Error(`Failed to record ${params.action} in audit trail (${params.module}): ${error.message}`)
    }
    return
  }

  try {
    await supabase.from('logs').insert(row)
  } catch (err) {
    // Audit logging must never break a caller that cannot be attributed.
    console.error('[audit] failed to write log', err)
  }
}