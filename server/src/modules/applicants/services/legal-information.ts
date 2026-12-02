import type { ApplicantLegalInformation } from '../types'

/**
 * Read an applicant's government IDs through `get_applicant_legal_information`,
 * the only supported read path once the values are encrypted at rest. The
 * function decrypts (falling back to legacy plaintext during the transition)
 * and authorizes: HR Staff, or the applicant who owns the row.
 *
 * `client` must be a caller-token Supabase client, never the service role,
 * because the function authorizes against auth.uid(). Values are never logged.
 */
export async function fetchApplicantLegalInformation(
  client: any,
  applicantId: string
): Promise<{ data: ApplicantLegalInformation | null; error: { message: string } | null }> {
  const [row, ids] = await Promise.all([
    // Only non-sensitive columns are read directly from the table.
    client.from('applicant_legal_information').select('id, applicant_id').eq('applicant_id', applicantId).maybeSingle(),
    client.rpc('get_applicant_legal_information', { p_applicant_id: applicantId }),
  ])

  if (row.error) return { data: null, error: { message: row.error.message } }
  if (ids.error) return { data: null, error: { message: ids.error.message } }

  const values = Array.isArray(ids.data) ? ids.data[0] : ids.data
  if (!row.data || !values) return { data: null, error: null }

  return {
    data: {
      id: row.data.id,
      applicant_id: row.data.applicant_id,
      sss_number: values.sss_number ?? null,
      pagibig_number: values.pagibig_number ?? null,
      philhealth_number: values.philhealth_number ?? null,
      tin_number: values.tin_number ?? null,
    },
    error: null,
  }
}
