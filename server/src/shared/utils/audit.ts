import { supabase } from '../../config/supabase'
import { logAudit } from './logger'

export type AuditAction = 'Create' | 'Update' | 'Delete' | 'Login' | 'Generate'

export async function writeAuditLog(params: {
  profileId: string | null
  module: string
  action: AuditAction
  oldValues?: unknown
  newValues?: unknown
  ipAddress?: string
}) {
  const row = logAudit(params)
  try {
    await supabase.from('logs').insert(row)
  } catch (err) {
    // Audit logging must never break the caller's transaction.
    console.error('[audit] failed to write log', err)
  }
}