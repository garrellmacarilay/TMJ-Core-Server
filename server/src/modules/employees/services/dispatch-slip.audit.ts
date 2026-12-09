// US-3.8: audit-trail writer for Dispatch Slip issuance.
//
// Acceptance criterion: "Log issuance in system logs." Same pattern as the ID
// and COE writers: the insert runs under the HR caller's access token so the
// `logs` RLS policy applies, and a failure is surfaced, not swallowed. The
// slip is only printed by the client after this succeeds.

export async function writeDispatchSlipAudit(params: {
  accessToken: string
  actingProfileId: string
  employeeId: string
  employeeNo: string
  workerName: string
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
      employee_id: params.employeeId,
      employee_no: params.employeeNo,
      document_type: 'Dispatch Slip',
      worker_name: params.workerName,
    },
    ip_address: params.ipAddress ?? null,
  })

  if (error) {
    throw new Error(`Failed to record Dispatch Slip issuance in audit trail: ${error.message}`)
  }
}
