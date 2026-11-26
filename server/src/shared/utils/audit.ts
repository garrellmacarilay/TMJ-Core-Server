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
 * modification — it must actually land. The authenticated route establishes
 * the actor, while the server's service-role client performs the append. This
 * prevents browser users from fabricating audit rows through the Data API.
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
  /** Presence means this is an attributed user mutation and failure is fatal. */
  accessToken?: string
}): Promise<void> {
  const row = logAudit(params)
  const url = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    const message = 'Audit storage is unavailable because the service role is not configured.'
    if (params.accessToken) throw new Error(message)
    console.error(`[audit] ${message}`)
    return
  }

  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await client.from('logs').insert(row)

  if (error && params.accessToken) {
    throw new Error(
      `Failed to record ${params.action} in audit trail (${params.module}): ${error.message}`
    )
  }
  if (error) {
    console.error('[audit] failed to write log', error.message)
  }
}
