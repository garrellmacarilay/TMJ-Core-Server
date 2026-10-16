// US-3.6: Certificate of Employment (COE) template generation.
//
// Builds the auto-populated COE payload from the worker's validated records,
// renders the A4 PDF with pdf-lib, registers the generated document, and
// writes the generation event to the `logs` audit table.
//
// All reads and writes run under the *caller's* access token so RLS policies
// evaluate as the HR user (same pattern as US-3.1 and US-3.5).

import type {
  HrDeploymentDetail,
  CoeData,
  GeneratedDocumentRow,
} from '../types'
import { WorkerService } from './worker.service'
import { writeCoeGenerationAudit } from './coe.audit'
import { renderCoePdf } from './coe.renderer'
import { toDateOnly, formatIdCardDate as formatCoeDate } from './id-card.service'

export class CoeService {
  private workerService = new WorkerService()

  /**
   * Assemble the COE payload from the worker's validated deployment record.
   */
  async getCoeData(employeeId: string, accessToken: string): Promise<CoeData> {
    const detail = await this.workerService.getDeploymentRecord(employeeId, accessToken)
    if (!detail) {
      throw Object.assign(new Error('Deployment record not found.'), { status: 404 })
    }
    return buildCoeData(detail)
  }

  /**
   * Generate the COE PDF for a worker, record the generation event in the
   * audit trail, and register the document.
   */
  async generateCoePdf(params: {
    employeeId: string
    accessToken: string
    actingProfileId: string
    ipAddress?: string
  }): Promise<{ pdf: Uint8Array; data: CoeData; record: GeneratedDocumentRow | null }> {
    const { employeeId, accessToken, actingProfileId, ipAddress } = params
    const data = await this.getCoeData(employeeId, accessToken)
    const pdf = await renderCoePdf(data)

    // Audit trail first: the acceptance criterion.
    await writeCoeGenerationAudit({
      accessToken,
      actingProfileId,
      data,
      ipAddress,
    })

    // Registry write is supplementary. Best-effort.
    let record: GeneratedDocumentRow | null = null
    try {
      record = await this.registerGeneratedDocument({
        accessToken,
        employeeId,
        generatedBy: actingProfileId,
        documentType: 'Certificate of Employment',
      })
    } catch (err) {
      console.error('[CoeService] generated_documents insert failed:', err)
    }

    return { pdf, data, record }
  }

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
 * Auto-populate the COE payload from the validated deployment record.
 */
export function buildCoeData(detail: HrDeploymentDetail): CoeData {
  const name = [detail.profile?.first_name, detail.profile?.middle_name, detail.profile?.last_name]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' ')

  const status = detail.employment_status
  if (status !== 'Trainee' && status !== 'Regular') {
    throw Object.assign(new Error('Employee employment status does not permit COE generation.'), { status: 409 })
  }

  const issuedDate = toDateOnly(new Date())

  const contractPeriod =
    detail.contract_start && detail.contract_end
      ? `${formatCoeDate(detail.contract_start)} – ${formatCoeDate(detail.contract_end)}`
      : null

  // Prefer hired_at if present, otherwise fall back to contract_start.
  const dateHired = (detail as any).hired_at ? (detail as any).hired_at.slice(0, 10) : (detail.contract_start ? detail.contract_start.slice(0, 10) : null)

  return {
    employee_id: detail.employee_id,
    employee_no: detail.employee_no,
    full_name: name || 'Unnamed Worker',
    position: detail.position ?? null,
    department: detail.department ?? null,
    company_name: detail.company_name ?? null,
    date_hired: dateHired,
    status: status,
    contract_period: contractPeriod,
    issued_date: issuedDate,
    verification_note: 'This certificate is issued for whatever legal purpose it may serve.',
  }
}
