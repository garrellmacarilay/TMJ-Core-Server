import type { GovernmentIdentifiers } from '../types'

/**
 * Read an employee's government IDs through the database function
 * `get_government_identifiers`, the only supported read path once the values
 * are encrypted at rest (TMJ government-ID encryption, Phase 2). The function
 * decrypts (falling back to legacy plaintext during the transition) and
 * enforces who may read: HR Staff, HR Manager, or the employee themselves.
 *
 * `client` must be a caller-token Supabase client, never the service role,
 * because the function authorizes against auth.uid().
 *
 * Returns the same `{ data, error }` shape Supabase queries use so callers can
 * keep their existing error handling. Values are never logged.
 */
export async function fetchGovernmentIdentifiers(
  client: any,
  employeeId: string
): Promise<{ data: GovernmentIdentifiers | null; error: { message: string } | null }> {
  const [row, ids] = await Promise.all([
    // Only non-sensitive columns are read directly from the table.
    client.from('government_identifiers').select('id, employee_id').eq('employee_id', employeeId).maybeSingle(),
    client.rpc('get_government_identifiers', { p_employee_id: employeeId }),
  ])

  if (row.error) return { data: null, error: { message: row.error.message } }
  if (ids.error) return { data: null, error: { message: ids.error.message } }

  const values = Array.isArray(ids.data) ? ids.data[0] : ids.data
  if (!row.data || !values) return { data: null, error: null }

  return {
    data: {
      id: row.data.id,
      employee_id: row.data.employee_id,
      sss_number: values.sss_number ?? null,
      philhealth_number: values.philhealth_number ?? null,
      pagibig_number: values.pagibig_number ?? null,
      tin_number: values.tin_number ?? null,
    },
    error: null,
  }
}
