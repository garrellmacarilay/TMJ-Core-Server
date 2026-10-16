export function logAudit(params: {
  profileId: string | null
  module: string
  action: string
  oldValues?: unknown
  newValues?: unknown
  ipAddress?: string
}) {
  const { profileId, module, action, oldValues, newValues, ipAddress } = params
  // Audit logging is delegated to the database `logs` table via a separate
  // service call; this helper exists so the applicant module has a single
  // consistent call site for audit entries.
  return {
    profile_id: profileId,
    module,
    action,
    old_values: oldValues ?? null,
    new_values: newValues ?? null,
    ip_address: ipAddress ?? null,
    created_at: new Date().toISOString(),
  }
}