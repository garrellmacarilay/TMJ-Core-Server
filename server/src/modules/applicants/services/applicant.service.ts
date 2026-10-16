import { supabase } from '../../../config/supabase'
import {
  ApplicantProfile,
  SubmitApplicationRequest,
  SubmitApplicationResponse,
  ApplicationStatus,
  ApplicantDocument,
} from '../types'
import { callSubmitApplication } from '../../../shared/utils/rpc'
import { writeAuditLog } from '../../../shared/utils/audit'
import { createSignedUrl, registerFileAsset } from '../../../shared/utils/storage'

export class ApplicantService {
  /**
   * Return the authenticated user's applicant profile, or null if the applicant
   * row has not been created yet (i.e. the application form has not been
   * submitted).
   */
  async getApplicantProfile(userId: string): Promise<ApplicantProfile | null> {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, first_name, middle_name, last_name, facebook_id')
      .eq('id', userId)
      .single()

    if (profileError) {
      throw new Error(profileError.message)
    }

    if (!profile) return null

    const { data: applicant, error: applicantError } = await supabase
      .from('applicants')
      .select('id')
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
    }
  }

  /**
   * Upload a single file to the applicant-documents storage bucket and return
   * the resulting `file_asset` id plus the signed download URL.
   */
  async registerUpload(params: {
    userId: string
    file: File
    documentName: string
  }): Promise<{ fileAssetId: string; signedUrl: string }> {
    const storagePath = `${params.userId}/${crypto.randomUUID()}`

    // Upload the raw file bytes to the private bucket.
    const { error: uploadError } = await supabase.storage
      .from('applicant-documents')
      .upload(storagePath, params.file, {
        upsert: false,
        contentType: params.file.type,
      })

    if (uploadError) {
      throw new Error(uploadError.message)
    }

    const asset = await registerFileAsset({
      uploadedBy: params.userId,
      originalFilename: params.file.name,
      fileType: params.file.type,
      fileSize: params.file.size,
      bucket: 'applicant-documents',
      storagePath,
      resourceType: 'applicant_document',
    })

    const signedUrl = await createSignedUrl('applicant-documents', storagePath)

    return { fileAssetId: asset.fileAssetId, signedUrl }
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
   * List the authenticated applicant's uploaded documents.
   */
  async listDocuments(userId: string): Promise<ApplicantDocument[]> {
    const profile = await this.getApplicantProfile(userId)
    const { data, error } = await supabase
      .from('applicant_documents')
      .select('*')
      .eq('applicant_id', profile?.applicant_id ?? '')
      .order('uploaded_at', { ascending: false })

    if (error) {
      throw new Error(error.message)
    }

    return data as ApplicantDocument[]
  }
}

export type { ApplicantService as default }
