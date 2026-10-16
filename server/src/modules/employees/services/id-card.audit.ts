// US-3.5: audit-trail writer for ID-generation events.
//
// Acceptance criterion: "Log ID generation events in audit trail." The insert
// runs under the HR caller's access token (the `logs` RLS policy requires an
// authenticated context; the shared `writeAuditLog` helper uses the anon-key
// singleton client, so generation events written through it would be rejected
// by RLS). Like the applicant module, an audit failure must not be swallowed —
// generation events are the record of who minted which ID.

import type { IdCardData } from '../types'

export async function writeGenerationAudit(params: {
  accessToken: string
  actingProfileId: string
  data: IdCardData
  ipAddress?: string
}): Promise<void> {
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${params.accessToken}` } },
  })

  const { error } = await client.from('logs').insert({
    profile_id: params.actingProfileId,
    module: 'document_generation',
    action: 'Generate',
    new_values: {
      employee_id: params.data.employee_id,
      employee_no: params.data.employee_no,
      document_type: `${params.data.card_type} ID`,
      worker_name: params.data.full_name,
      card_type: params.data.card_type,
      issued_date: params.data.issued_date,
      valid_until: params.data.valid_until,
    },
    ip_address: params.ipAddress ?? null,
  })

  if (error) {
    throw new Error(`Failed to record ID generation in audit trail: ${error.message}`)
  }
}