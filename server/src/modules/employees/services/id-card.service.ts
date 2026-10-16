// US-3.5: Trainee / Regular ID template generation.
//
// Builds the auto-populated ID payload from the worker's validated records,
// renders the CR80 PDF (front + back) with pdf-lib, registers the generated
// document, and writes the generation event to the `logs` audit table.
//
// All reads and writes run under the *caller's* access token so RLS policies
// evaluate as the HR user (same pattern as the US-3.1 deployment-record
// service) — the server's singleton client uses the anon key.

import type {
  HrDeploymentDetail,
  IdCardData,
  IdCardType,
  GeneratedDocumentRow,
} from '../types'
import { WorkerService } from './worker.service'
import { writeGenerationAudit } from './id-card.audit'
import { renderIdCardPdf } from './id-card.renderer'

const VALIDITY_YEARS = 1

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Local (not UTC) ISO date so an ID issued near midnight reflects the HR
 *  staff's calendar day, matching how the dates are displayed in the UI. */
export function toDateOnly(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  if (!y || !m || !d) return ''
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const idx = Number(m) - 1
  if (idx < 0 || idx > 11) return ''
  return `${months[idx]} ${Number(d)}, ${y}`
}

function addYears(iso: string, years: number): string {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) {
    throw Object.assign(new Error(`Invalid date value: ${iso}`), { status: 400 })
  }
  d.setFullYear(d.getFullYear() + years)
  return toDateOnly(d)
}

export class IdCardService {
  private workerService = new WorkerService()

  /**
   * Assemble the ID payload from the worker's validated deployment record.
   * Trainee and Regular IDs share the data source but resolve distinct
   * validity windows and card art (see `renderIdCardPdf`).
   */
  async getIdCardData(employeeId: string, accessToken: string, cardType?: IdCardType): Promise<IdCardData> {
    const detail = await this.workerService.getDeploymentRecord(employeeId, accessToken)
    if (!detail) {
      throw Object.assign(new Error('Deployment record not found.'), { status: 404 })
    }
    return buildIdCardData(detail, cardType)
  }

  /**
   * Generate the ID PDF for a worker, record the generation event in the
   * audit trail (acceptance criterion — a failed insert surfaces as an error
   * rather than silently dropping the event), and register the document.
   * Returns the bytes and the registry row when the registry write succeeded.
   */
  async generateIdCardPdf(params: {
    employeeId: string
    accessToken: string
    actingProfileId: string
    cardType?: IdCardType
    ipAddress?: string
  }): Promise<{ pdf: Uint8Array; data: IdCardData; record: GeneratedDocumentRow | null }> {
    const { employeeId, accessToken, actingProfileId, cardType, ipAddress } = params
    const data = await this.getIdCardData(employeeId, accessToken, cardType)
    const pdf = await renderIdCardPdf(data)

    // Audit trail first: the acceptance criterion. Fails the request loudly.
    await writeGenerationAudit({
      accessToken,
      actingProfileId,
      data,
      ipAddress,
    })

    // Registry write is supplementary (the `generated_documents` table still
    // lacks its RLS policies — see pending-review migration 00004). Best-effort
    // so ID issuance isn't blocked by the pending governed change; mirrors the
    // applicant module's non-fatal notification insert.
    let record: GeneratedDocumentRow | null = null
    try {
      record = await this.registerGeneratedDocument({
        accessToken,
        employeeId,
        generatedBy: actingProfileId,
        documentType: `${data.card_type} ID`,
      })
    } catch (err) {
      console.error('[IdCardService] generated_documents insert failed (see pending-review 00004):', err)
    }

    return { pdf, data, record }
  }

  /** Persist the generation in the `generated_documents` registry. Runs under
   *  the HR caller's token so the table's RLS policies apply — see the drafted
   *  (pending approval) migration 00004 which adds them. */
  private async registerGeneratedDocument(params: {
    accessToken: string
    employeeId: string
    generatedBy: string
    documentType: string
  }): Promise<GeneratedDocumentRow> {
    const { createClient } = await import('@supabase/supabase-js')
    const client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${params.accessToken}` } },
    })

    const { data, error } = await client
      .from('generated_documents')
      .insert({
        employee_id: params.employeeId,
        generated_by: params.generatedBy,
        document_type: params.documentType,
      })
      .select('id, employee_id, document_type, generated_by, created_at')
      .single()

    if (error) {
      throw new Error(`Failed to record generated document: ${error.message}`)
    }

    return data as GeneratedDocumentRow
  }
}

/**
 * Auto-populate the ID payload from the validated deployment record.
 *
 * The card type resolves from the worker's `employment_status` — the same
 * validated value the deployment CRUD maintains — unless HR explicitly picks
 * a variant, which must still match the record (HR cannot mint a "Regular" ID
 * for a trainee).
 */
export function buildIdCardData(detail: HrDeploymentDetail, requestedType?: IdCardType): IdCardData {
  const name = [detail.profile?.first_name, detail.profile?.middle_name, detail.profile?.last_name]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' ')

  const status = detail.employment_status
  if (status !== 'Trainee' && status !== 'Regular') {
    throw Object.assign(new Error('Employee employment status does not permit ID generation.'), { status: 409 })
  }
  if (requestedType && requestedType !== status) {
    throw Object.assign(
      new Error(`Worker is a validated ${status}; a ${requestedType} ID cannot be generated for them.`),
      { status: 409 }
    )
  }

  const issuedDate = toDateOnly(new Date())

  // Trainee IDs expire with the deployment contract; Regular IDs run a fixed
  // year from issue. A contract end date in the past still expires as dated —
  // HR is expected to renew the deployment before re-issuing.
  const validUntil =
    status === 'Trainee'
      ? detail.contract_end
        ? detail.contract_end.slice(0, 10)
        : addYears(issuedDate, VALIDITY_YEARS)
      : addYears(issuedDate, VALIDITY_YEARS)

  const contractPeriod =
    detail.contract_start && detail.contract_end
      ? `${formatDate(detail.contract_start)} – ${formatDate(detail.contract_end)}`
      : null

  return {
    employee_id: detail.employee_id,
    employee_no: detail.employee_no,
    card_type: status,
    first_name: detail.profile?.first_name ?? '',
    middle_name: detail.profile?.middle_name ?? null,
    last_name: detail.profile?.last_name ?? '',
    full_name: name || 'Unnamed Worker',
    position: detail.position ?? null,
    department: detail.department ?? null,
    company_name: detail.company_name ?? null,
    issued_date: issuedDate,
    valid_until: validUntil,
    contract_period: contractPeriod,
    date_hired: detail.contract_start ? detail.contract_start.slice(0, 10) : null,
    emergency_contact: detail.personal_information?.emergency_contact ?? null,
    emergency_contact_number: detail.personal_information?.emergency_contact_number ?? null,
    address: detail.personal_information?.address ?? null,
    tin_number: detail.government_identifiers?.tin_number ?? null,
    verification_note: 'Verified by TMJ Manpower Services',
  }
}

export { formatDate as formatIdCardDate }