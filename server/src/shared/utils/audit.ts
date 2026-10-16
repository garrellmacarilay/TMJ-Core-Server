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

export async function writeAuditLog(params: {
  profileId: string | null
  module: string
  action: AuditAction
  oldValues?: unknown
  newValues?: unknown
  ipAddress?: string
}) {
  // If no explicit IP was provided, leave it null — the caller may be a
  // background job or CLI context where IP is not applicable.
  const row = logAudit(params)
  try {
    await supabase.from('logs').insert(row)
  } catch (err) {
    // Audit logging must never break the caller's transaction.
    console.error('[audit] failed to write log', err)
  }
}