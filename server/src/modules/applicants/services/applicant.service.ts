import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import {
  ApplicantProfile,
  SubmitApplicationRequest,
  SubmitApplicationResponse,
  ApplicationStatus,
  ApplicantDocument,
  ApplicationReviewListItem,
  ApplicationReviewDetail,
  ApplicationReviewDecision,
} from '../types'
import { callSubmitApplication } from '../../../shared/utils/rpc'
import { writeAuditLog } from '../../../shared/utils/audit'
import { maskGovernmentIds } from '../../../shared/utils/mask-ids'
import { fetchApplicantLegalInformation } from './legal-information'
import { createNotification } from '../../notifications/services/notification.service'
import {
  createPrivateDownloadUrl,
  deletePrivateFile,
  uploadPrivateFile,
} from '../../../shared/storage/b2'

export interface ApplicantUploadFile {
  buffer: Buffer
  originalname: string
  mimetype: string
  size: number
}

export class ApplicantService {
  // ---------------------------------------------------------------------------
  // US-3.4: HR Staff Review Online Application
  //
  // These methods run under the *caller's* access token so RLS policies
  // evaluate as the HR user (who holds the 'HR Staff' / 'HR Manager' / 'Owner'
  // role). Every mutating action writes to the `logs` audit table attributed
  // to the acting HR user, with before/after values for corrections.
  // ---------------------------------------------------------------------------

  /** Build a Supabase client authenticated as the HR caller (RLS-safe).
   *  Mirrors WorkerService.hrClient — the server's singleton client uses the
   *  anon key, so RLS only applies through the per-request user client. */
  private hrClient(accessToken: string) {
    const { createClient } = require('@supabase/supabase-js')
    const supabaseUrl = process.env.SUPABASE_URL!
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY!
    return createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })
  }

  /**
   * List applications for the HR review queue, optionally filtered by status
   * and searchable by applicant name or application number.
   */
  async listApplications(params: {
    accessToken: string
    status?: string
    search?: string
    limit?: number
    offset?: number
  }): Promise<{ data: ApplicationReviewListItem[]; count: number | null }> {
    const client = this.hrClient(params.accessToken)
    const { status, search, limit = 50, offset = 0 } = params

    let query = client
      .from('applicants')
      .select(
        `id, application_no, status, date_applied, remarks, created_at,
         profile:profiles!inner(first_name, middle_name, last_name),
         applicant_documents(document_name, category)`,
        { count: 'exact' }
      )

    if (status) {
      query = query.eq('status', status as ApplicationStatus)
    }

    // Search: match name (profile) or application number. Standalone .ilike
    // filters, not `or()` — embedded/joined columns are not valid inside
    // PostgREST `or()` expressions.
    if (search) {
      query = query
        .ilike('profiles.first_name', `%${search}%`)
        .or(`profiles.middle_name.ilike.%${search}%`)
        .or(`profiles.last_name.ilike.%${search}%`)
        .or(`application_no.ilike.%${search}%`)
    }

    query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1)

    const { data, error, count } = await query
    if (error) {
      throw new Error(error.message)
    }

    const formatted = (data || []).map((row: any) => ({
      id: row.id,
      application_no: row.application_no,
      status: row.status as ApplicationStatus,
      date_applied: row.date_applied,
      remarks: row.remarks,
      created_at: row.created_at,
      profile: {
        id: row.profile_id,
        first_name: row.profile?.first_name ?? '',
        middle_name: row.profile?.middle_name ?? null,
        last_name: row.profile?.last_name ?? '',
      },
      document_count: (row.applicant_documents || []).length,
    }))

    return { data: formatted, count }
  }

  /**
   * Get the full application record for review: profile, personal/legal/edu/
   * employment data, documents with signed preview URLs, and stage history.
   */
  async getApplicationForReview(
    applicantId: string,
    accessToken: string
  ): Promise<ApplicationReviewDetail | null> {
    const client = this.hrClient(accessToken)

    const { data, error } = await client
      .from('applicants')
      .select(
        `id, profile_id, application_no, status, date_applied, remarks,
         profile:profiles(first_name, middle_name, last_name),
         legal_information:applicant_legal_information!left(id, applicant_id),
         educational_background:applicant_educational_background!left(*),
         employment_history:applicant_employment_history!left(*),
         documents:applicant_documents!left(id, applicant_id, requirement_id, file_asset_id, category, document_name, original_filename, file_type, file_size, uploaded_at, is_current, review_status, rejection_reason, reviewed_at),
         stage_history:applicant_stage_history!left(stage, started_at, completed_at, remarks, created_by)`
      )
      .eq('id', applicantId)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null
      throw new Error(error.message)
    }

    const row = data as any
    // Government IDs are decrypted by the database function, never read from the table.
    const legalInfo = await fetchApplicantLegalInformation(client, applicantId)
    if (legalInfo.error) throw new Error(legalInfo.error.message)
    // Superseded upload versions stay in the table for audit but are not reviewed.
    const docs = ((row.documents || []) as ApplicantDocument[]).filter((doc) => doc.is_current !== false)

    // personal_information is keyed by profile_id (indirect relationship — no
    // FK from applicants, so PostgREST cannot embed it). Fetch it separately.
    const { data: personalInfoRow } = await client
      .from('personal_information')
      .select('*')
      .eq('profile_id', row.profile_id)
      .maybeSingle()

    // Signed preview URLs for each document (the bucket is private). Failures
    // are non-fatal — the document is still listed without a preview.
    const documentsWithPreviews = await Promise.all(
      docs.map(async (doc) => {
        let previewUrl: string | null = null
        const assetId = doc.file_asset_id
        if (assetId) {
          const { data: asset } = await client
            .from('file_assets')
            .select('bucket, storage_path, storage_provider, original_filename, cloudinary_url, secure_url')
            .eq('id', assetId)
            .single()
          if (asset?.storage_provider === 'b2' && asset.storage_path) {
            // The asset row was read through the HR caller's RLS client, so
            // signing it here does not widen access.
            previewUrl = await createPrivateDownloadUrl(asset.storage_path, asset.original_filename).catch(() => null)
          } else if (asset?.bucket && asset?.storage_path) {
            const { data: signed } = await client.storage
              .from(asset.bucket)
              .createSignedUrl(asset.storage_path, 3600)
            previewUrl = signed?.signedUrl ?? asset.secure_url ?? asset.cloudinary_url ?? null
          } else if (asset?.secure_url || asset?.cloudinary_url) {
            previewUrl = asset.secure_url ?? asset.cloudinary_url ?? null
          }
        }
        return { ...doc, preview_url: previewUrl }
      })
    )

    return {
      id: row.id,
      profile_id: row.profile_id,
      application_no: row.application_no,
      status: row.status,
      date_applied: row.date_applied,
      remarks: row.remarks,
      profile: {
        id: row.profile_id,
        first_name: row.profile?.first_name ?? '',
        middle_name: row.profile?.middle_name ?? null,
        last_name: row.profile?.last_name ?? '',
      },
      personal_information: personalInfoRow ?? null,
      legal_information: legalInfo.data,
      educational_background: row.educational_background || [],
      employment_history: row.employment_history || [],
      documents: documentsWithPreviews,
      stage_history: row.stage_history || [],
    }
  }

  /**
   * Correct an application's submitted data during review (US-3.4 AC: edit).
   * Each provided section replaces its stored data; child rows (education,
   * employment) are synced so that rows omitted from the payload are deleted
   * and rows without an id are inserted.
   */
  async updateApplicationData(params: {
    accessToken: string
    applicantId: string
    actingProfileId: string
    ipAddress?: string
    profile?: { first_name: string; middle_name?: string | null; last_name: string }
    personalInformation?: Record<string, unknown>
    legalInformation?: Record<string, unknown>
    educationalBackground?: Array<Record<string, unknown>>
    employmentHistory?: Array<Record<string, unknown>>
  }): Promise<void> {
    const { accessToken, applicantId, actingProfileId, ipAddress, profile, personalInformation, legalInformation, educationalBackground, employmentHistory } = params
    const client = this.hrClient(accessToken)

    // Snapshot the current record for the audit trail before mutating.
    const before = await this.getApplicationForReview(applicantId, accessToken)
    if (!before) {
      throw new Error('Application not found.')
    }
    const oldValues = {
      applicant_id: applicantId,
      application_no: before.application_no,
      profile: before.profile,
      personal_information: before.personal_information,
      // Audit rows never hold full government IDs (last 4 only).
      legal_information: maskGovernmentIds(before.legal_information as Record<string, unknown> | null),
      educational_background: before.educational_background,
      employment_history: before.employment_history,
    }

    // 1. Correct the profile name fields (backed by profiles RLS: HR roles).
    if (profile) {
      const updates: Record<string, unknown> = {
        first_name: profile.first_name,
        last_name: profile.last_name,
      }
      if (profile.middle_name !== undefined) updates.middle_name = profile.middle_name
      const { error } = await client.from('profiles').update(updates).eq('id', before.profile_id)
      if (error) throw new Error(error.message)
    }

    // 2. Correct personal information (one row per profile).
    if (personalInformation) {
      const { error } = await client
        .from('personal_information')
        .update(personalInformation)
        .eq('profile_id', before.profile_id)
      if (error) throw new Error(error.message)
    }

    // 3. Correct legal information (one row per applicant). Update-then-insert
    // rather than upsert: the encrypt-on-write trigger moves plaintext into the
    // *_enc columns, and an ON CONFLICT upsert would overwrite the plaintext
    // column with the trigger's NULL and silently keep the old encrypted value.
    if (legalInformation) {
      const { data: updated, error: updateError } = await client
        .from('applicant_legal_information')
        .update(legalInformation)
        .eq('applicant_id', applicantId)
        .select('id')
      if (updateError) throw new Error(updateError.message)
      if (!updated || updated.length === 0) {
        const { error: insertError } = await client
          .from('applicant_legal_information')
          .insert({ applicant_id: applicantId, ...legalInformation })
        if (insertError) throw new Error(insertError.message)
      }
    }

    // 4. Sync education rows.
    if (educationalBackground) {
      await this.syncChildRows({
        client,
        table: 'applicant_educational_background',
        applicantId,
        rows: educationalBackground,
      })
    }

    // 5. Sync employment rows.
    if (employmentHistory) {
      await this.syncChildRows({
        client,
        table: 'applicant_employment_history',
        applicantId,
        rows: employmentHistory,
      })
    }

    // The audit log records only the sections that were actually corrected so
    // untouched sections don't read as "cleared to null" in before/after diffs.
    const correctedSections = {
      ...(profile ? { profile } : {}),
      ...(personalInformation ? { personal_information: personalInformation } : {}),
      ...(legalInformation ? { legal_information: maskGovernmentIds(legalInformation) } : {}),
      ...(educationalBackground ? { educational_background: educationalBackground } : {}),
      ...(employmentHistory ? { employment_history: employmentHistory } : {}),
    }

    await writeAuditLog({
      profileId: actingProfileId,
      module: 'applications',
      action: 'Update',
      oldValues,
      newValues: {
        applicant_id: applicantId,
        application_no: before.application_no,
        ...correctedSections,
      },
      ipAddress,
      accessToken,
    })
  }

  /**
   * Approve or reject an application (US-3.4 AC: decision + audit). Rejections
   * require a reason in `remarks`. Also appends a stage-history entry so the
   * review outcome is traceable on the application itself.
   */
  async decideApplication(params: {
    accessToken: string
    applicantId: string
    actingProfileId: string
    ipAddress?: string
    decision: ApplicationReviewDecision
    remarks?: string | null
  }): Promise<{ application_no: string; status: ApplicationStatus }> {
    const { accessToken, applicantId, actingProfileId, ipAddress, decision, remarks } = params
    const client = this.hrClient(accessToken)

    const { data: current, error: fetchError } = await client
      .from('applicants')
      .select('id, application_no, status, profile_id')
      .eq('id', applicantId)
      .single()

    if (fetchError || !current) {
      throw new Error('Application not found.')
    }

    const oldStatus = current.status as ApplicationStatus
    if (oldStatus === decision) {
      return { application_no: current.application_no, status: oldStatus }
    }
    if (oldStatus !== 'Pending') {
      throw new Error(`Application is already ${oldStatus}; only pending applications can be reviewed.`)
    }

    const { error: updateError } = await client
      .from('applicants')
      .update({
        status: decision,
        remarks: remarks ?? null,
      })
      .eq('id', applicantId)

    if (updateError) throw new Error(updateError.message)

    // Close the open 'Review' stage and append the outcome stage.
    await client
      .from('applicant_stage_history')
      .update({ completed_at: new Date().toISOString() })
      .eq('applicant_id', applicantId)
      .eq('stage', 'Review')
      .is('completed_at', null)

    const { error: stageError } = await client.from('applicant_stage_history').insert({
      applicant_id: applicantId,
      stage: decision,
      remarks:
        remarks ??
        (decision === 'Approved'
          ? 'Application approved during review'
          : 'Application rejected during review'),
      created_by: actingProfileId,
    })
    if (stageError) {
      // The decision is persisted; a stage-history failure must not roll the
      // status back, but it is surfaced in the audit trail context.
      console.error('[ApplicantService] stage history insert failed:', stageError.message)
    }

    // Notify the applicant in-dashboard (v1 notification channel). Server-side
    // insert: the HR caller has no INSERT grant on notifications under TMJ-121.
    const isApprove = decision === 'Approved'
    await createNotification({
      sender_id: actingProfileId,
      receiver_id: current.profile_id,
      title: isApprove ? 'Application Approved' : 'Application Rejected',
      message: isApprove
        ? `Your application ${current.application_no} has been approved.`
        : `Your application ${current.application_no} was rejected.${remarks ? ` Reason: ${remarks}` : ''}`,
      type: isApprove ? 'Approval' : 'Decline',
    }, ['Applicant'])

    await writeAuditLog({
      profileId: actingProfileId,
      module: 'applications',
      action: 'Update',
      oldValues: {
        applicant_id: applicantId,
        application_no: current.application_no,
        status: oldStatus,
      },
      newValues: {
        applicant_id: applicantId,
        application_no: current.application_no,
        status: decision,
        remarks: remarks ?? null,
      },
      ipAddress,
      accessToken,
    })

    return { application_no: current.application_no, status: decision }
  }

  /**
   * Upsert rows for a child collection (education / employment) so a review
   * correction replaces the stored set: rows carrying an id are updated, rows
   * without an id are inserted, and stored rows omitted from the payload are
   * deleted. Each row is validated client-side by the zod schema before this
   * is reached.
   */
  private async syncChildRows(params: {
    client: any
    table: string
    applicantId: string
    rows: Array<Record<string, unknown>>
  }): Promise<void> {
    const { client, table, applicantId, rows } = params

    const { data: existing, error: fetchError } = await client
      .from(table)
      .select('id')
      .eq('applicant_id', applicantId)

    if (fetchError) throw new Error(fetchError.message)
    const existingIds = new Set<string>((existing || []).map((r: any) => r.id as string))

    const keepIds = new Set<string>()
    const inserts: Array<Record<string, unknown>> = []
    const updates: Array<{ id: string; values: Record<string, unknown> }> = []

    for (const row of rows) {
      const { id, ...values } = row
      if (typeof id === 'string' && id && existingIds.has(id)) {
        keepIds.add(id)
        updates.push({ id, values })
      } else if (typeof id === 'string' && id) {
        // Id supplied but not found for this applicant — treat as an insert
        // so a client cannot hijack another applicant's row via id guessing.
        inserts.push(values)
      } else {
        inserts.push(values)
      }
    }

    if (inserts.length > 0) {
      const { error } = await client
        .from(table)
        .insert(inserts.map((values) => ({ applicant_id: applicantId, ...values })))
      if (error) throw new Error(error.message)
    }

    for (const { id, values } of updates) {
      const { error } = await client.from(table).update(values).eq('id', id)
      if (error) throw new Error(error.message)
    }

    // Delete stored rows that the corrected payload no longer contains.
    const deleteIds = [...existingIds].filter((id) => !keepIds.has(id))
    if (deleteIds.length > 0) {
      const { error } = await client.from(table).delete().in('id', deleteIds)
      if (error) throw new Error(error.message)
    }
  }

  /**
   * Return the authenticated user's applicant profile, or null if the applicant
   * row has not been created yet (i.e. the application form has not been
   * submitted).
   */
  async getApplicantProfile(userId: string, accessToken: string): Promise<ApplicantProfile | null> {
    // Caller-token client: TMJ-121 revoked all anon access to profiles/applicants,
    // and the *_select_own RLS policies scope these reads to the applicant.
    const client = this.hrClient(accessToken)
    const { data: profile, error: profileError } = await client
      .from('profiles')
      .select('id, first_name, middle_name, last_name, facebook_id')
      .eq('id', userId)
      .single()

    if (profileError) {
      throw new Error(profileError.message)
    }

    if (!profile) return null

    const { data: applicant, error: applicantError } = await client
      .from('applicants')
      .select('id, application_no, status, date_applied, remarks')
      .eq('profile_id', userId)
      .single()

    if (applicantError && applicantError.code !== 'PGRST116') {
      throw new Error(applicantError.message)
    }

    return {
      id: profile.id,
      first_name: profile.first_name,
      middle_name: profile.middle_name,
      last_name: profile.last_name,
      email: '',
      applicant_id: applicant?.id ?? null,
      application: applicant
        ? {
            application_no: applicant.application_no,
            status: applicant.status as ApplicationStatus,
            date_applied: applicant.date_applied ?? null,
            // Only the rejection reason is meant for the applicant (it is also
            // sent in the decision notification); other HR remarks stay internal.
            remarks: applicant.status === 'Rejected' ? applicant.remarks ?? null : null,
          }
        : null,
    }
  }

  /**
   * Upload a single file to private B2 storage, persist its authoritative
   * metadata, and return a short-lived download URL.
   */
  async registerUpload(params: {
    userId: string
    file: ApplicantUploadFile
    documentName: string
  }): Promise<{ fileAssetId: string; signedUrl: string }> {
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(params.file.mimetype)) {
      throw new Error('Only PDF, JPG, and PNG documents are allowed.')
    }

    const uploaded = await uploadPrivateFile({
      ownerId: params.userId,
      scope: 'applicants',
      category: params.documentName,
      buffer: params.file.buffer,
      contentType: params.file.mimetype as 'application/pdf' | 'image/jpeg' | 'image/png',
    })
    const admin = getSupabaseAdmin()
    const { data: asset, error: assetError } = await admin
      .from('file_assets')
      .insert({
        uploaded_by: params.userId,
        original_filename: params.file.originalname,
        file_type: params.file.mimetype,
        file_size: params.file.size,
        bucket: uploaded.bucket,
        storage_path: uploaded.key,
        storage_provider: 'b2',
        checksum_sha256: uploaded.checksumSha256,
        resource_type: 'applicant_document',
      })
      .select('id')
      .single()
    if (assetError) {
      await deletePrivateFile(uploaded.key)
      throw new Error(assetError.message)
    }

    const signedUrl = await createPrivateDownloadUrl(uploaded.key, params.file.originalname)
    return { fileAssetId: asset.id, signedUrl }
  }

  /**
   * Persist the complete application (profile update + intake data) via the
   * `submit_application` RPC so it runs atomically under the caller's RLS
   * context.
   */
  async submitApplication(
    userId: string,
    accessToken: string,
    payload: SubmitApplicationRequest
  ): Promise<SubmitApplicationResponse> {
    const result = await callSubmitApplication(accessToken, {
      profile: payload.profile,
      personal_information: payload.personal_information,
      legal_information: payload.legal_information,
      educational_background: payload.educational_background,
      employment_history: payload.employment_history,
      documents: payload.documents,
    } as unknown as Record<string, any>)

    await writeAuditLog({
      profileId: userId,
      module: 'applicants',
      action: 'Create',
      newValues: { application_no: result.application_no, applicant_id: result.applicant_id },
      accessToken,
    })

    return {
      success: result.success,
      message: result.success ? 'Application submitted successfully.' : 'Submission failed.',
      applicant_id: result.applicant_id,
      application_no: result.application_no,
      status: result.status as ApplicationStatus,
      submitted_at: result.submitted_at,
    }
  }

  /**
   * Reject one current document of a pending application (US-3.4 document
   * review). Runs as the HR caller so the `applicant_documents_update_staff`
   * RLS policy applies. The application status itself is not changed.
   */
  async rejectDocument(params: {
    accessToken: string
    applicantId: string
    documentId: string
    actingProfileId: string
    ipAddress?: string
    reason: string
  }): Promise<{ id: string; review_status: 'Rejected'; rejection_reason: string; reviewed_at: string }> {
    const fail = (status: number, message: string) => Object.assign(new Error(message), { status })
    const client = this.hrClient(params.accessToken)

    const { data: doc, error } = await client
      .from('applicant_documents')
      .select('id, applicant_id, document_name, is_current, review_status, rejection_reason, applicant:applicants!inner(status, application_no)')
      .eq('id', params.documentId)
      .eq('applicant_id', params.applicantId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!doc) throw fail(404, 'Document not found for this application.')

    const applicant = Array.isArray((doc as any).applicant) ? (doc as any).applicant[0] : (doc as any).applicant
    if (applicant?.status !== 'Pending') throw fail(409, 'Only documents of pending applications can be reviewed.')
    if (!doc.is_current) throw fail(409, 'This document has been replaced by a newer upload.')
    if (doc.review_status === 'Rejected') throw fail(409, 'This document is already rejected.')

    const reviewedAt = new Date().toISOString()
    const { data: updated, error: updateError } = await client
      .from('applicant_documents')
      .update({
        review_status: 'Rejected',
        rejection_reason: params.reason,
        reviewed_by: params.actingProfileId,
        reviewed_at: reviewedAt,
      })
      .eq('id', params.documentId)
      .eq('review_status', doc.review_status) // no lost update if another reviewer acted first
      .select('id')
    if (updateError) throw new Error(updateError.message)
    if (!updated?.length) throw fail(409, 'The document was changed by another reviewer. Reload and try again.')

    await writeAuditLog({
      profileId: params.actingProfileId,
      module: 'applications',
      action: 'Update',
      oldValues: { document_id: doc.id, application_no: applicant.application_no, review_status: doc.review_status, rejection_reason: doc.rejection_reason },
      newValues: { document_id: doc.id, application_no: applicant.application_no, review_status: 'Rejected', rejection_reason: params.reason },
      ipAddress: params.ipAddress,
      accessToken: params.accessToken,
    })

    return { id: doc.id, review_status: 'Rejected', rejection_reason: params.reason, reviewed_at: reviewedAt }
  }

  /**
   * DRAFT (approved to draft by Gar 2026-11-30; merge needs approval).
   * Replace one of the applicant's own Rejected documents with a newly
   * uploaded private-B2 file. The old row is kept as Superseded history and
   * the new row links to it via supersedes_document_id.
   *
   * Ownership and state are read with the applicant's token (RLS
   * `applicant_documents_select_own`); the two writes use the service role
   * because applicants have no INSERT/UPDATE on applicant_documents.
   * ponytail: two writes compensated in code, not one transaction; upgrade
   * path is a SECURITY DEFINER RPC (governed migration).
   */
  async replaceRejectedDocument(params: {
    userId: string
    accessToken: string
    documentId: string
    fileAssetId: string
  }): Promise<{ id: string; version_number: number; review_status: 'Submitted' }> {
    const fail = (status: number, message: string) => Object.assign(new Error(message), { status })
    const caller = this.hrClient(params.accessToken)

    const { data: doc, error } = await caller
      .from('applicant_documents')
      .select('id, applicant_id, requirement_id, category, document_name, version_number, is_current, review_status, applicant:applicants!inner(profile_id, status, application_no)')
      .eq('id', params.documentId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    const applicant = doc && (Array.isArray((doc as any).applicant) ? (doc as any).applicant[0] : (doc as any).applicant)
    if (!doc || applicant?.profile_id !== params.userId) throw fail(404, 'Document not found.')
    if (applicant.status !== 'Pending') throw fail(409, 'Documents can only be replaced while the application is pending.')
    if (!doc.is_current || doc.review_status !== 'Rejected') throw fail(409, 'Only the current rejected version of a document can be replaced.')

    const { data: asset, error: assetError } = await caller
      .from('file_assets')
      .select('id, original_filename, file_type, file_size, storage_provider, uploaded_by')
      .eq('id', params.fileAssetId)
      .maybeSingle()
    if (assetError) throw new Error(assetError.message)
    if (!asset || asset.uploaded_by !== params.userId || asset.storage_provider !== 'b2') {
      throw fail(400, 'Upload the replacement file first.')
    }

    const admin = getSupabaseAdmin()
    const { data: used } = await admin.from('applicant_documents').select('id').eq('file_asset_id', asset.id).limit(1)
    if (used?.length) throw fail(409, 'This file has already been submitted.')

    // Retire the rejected version first: the partial unique index allows one
    // current row per (applicant, requirement).
    const { data: retired, error: retireError } = await admin
      .from('applicant_documents')
      .update({ is_current: false, review_status: 'Superseded' })
      .eq('id', doc.id)
      .eq('is_current', true)
      .eq('review_status', 'Rejected')
      .select('id')
    if (retireError) throw new Error(retireError.message)
    if (!retired?.length) throw fail(409, 'The document changed while you were uploading. Reload and try again.')

    const nextVersion = doc.version_number + 1
    const { data: created, error: insertError } = await admin
      .from('applicant_documents')
      .insert({
        applicant_id: doc.applicant_id,
        requirement_id: doc.requirement_id,
        file_asset_id: asset.id,
        category: doc.category,
        document_name: doc.document_name,
        original_filename: asset.original_filename,
        file_type: asset.file_type,
        file_size: asset.file_size,
        version_number: nextVersion,
        supersedes_document_id: doc.id,
      })
      .select('id')
      .single()
    if (insertError || !created) {
      await admin.from('applicant_documents').update({ is_current: true, review_status: 'Rejected' }).eq('id', doc.id)
      throw new Error(insertError?.message || 'Could not save the replacement document.')
    }

    await writeAuditLog({
      profileId: params.userId,
      module: 'applications',
      action: 'Update',
      oldValues: { document_id: doc.id, application_no: applicant.application_no, review_status: 'Rejected', version_number: doc.version_number },
      newValues: { document_id: created.id, application_no: applicant.application_no, review_status: 'Submitted', version_number: nextVersion, supersedes_document_id: doc.id },
      accessToken: params.accessToken,
    })
    return { id: created.id, version_number: nextVersion, review_status: 'Submitted' }
  }

  /**
   * List the authenticated applicant's uploaded documents.
   */
  async listDocuments(userId: string, accessToken: string): Promise<ApplicantDocument[]> {
    const profile = await this.getApplicantProfile(userId, accessToken)
    if (!profile?.applicant_id) return []
    const { data, error } = await this.hrClient(accessToken)
      .from('applicant_documents')
      .select('id, applicant_id, requirement_id, category, document_name, original_filename, file_type, file_size, uploaded_at, is_current, review_status, rejection_reason, reviewed_at')
      .eq('applicant_id', profile.applicant_id)
      .eq('is_current', true)
      .order('uploaded_at', { ascending: false })

    if (error) {
      throw new Error(error.message)
    }

    return data as ApplicantDocument[]
  }
}

export type { ApplicantService as default }
