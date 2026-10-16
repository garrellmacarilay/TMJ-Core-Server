// US-3.6: audit-trail writer for COE-generation events.
//
// Acceptance criterion: "Record issuance in audit logs." The insert runs under
// the HR caller's access token (the `logs` RLS policy requires an
// authenticated context; the shared `writeAuditLog` helper uses the anon-key
// singleton client, so generation events written through it would be rejected
// by RLS). Like US-3.5, an audit failure must not be swallowed — generation
// events are the record of who issued which certificate.

import type { CoeData } from '../types'

export async function writeCoeGenerationAudit(params: {
  accessToken: string
  actingProfileId: string
  data: CoeData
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
      document_type: 'Certificate of Employment',
      worker_name: params.data.full_name,
      status: params.data.status,
      issued_date: params.data.issued_date,
    },
    ip_address: params.ipAddress ?? null,
  })

  if (error) {
    throw new Error(`Failed to record COE generation in audit trail: ${error.message}`)
  }
}
