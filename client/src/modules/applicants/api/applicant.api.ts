import { supabase } from '@/shared/config/supabase'
import type {
  EducationLevel,
  PersonalInformation,
  LegalInformation,
  EducationalBackground,
  EmploymentHistory,
  DocumentEntry,
} from '../types'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

export async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export async function authHeaders(): Promise<HeadersInit> {
  const token = await getAccessToken()
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export interface ApplicantProfile {
  id: string
  first_name: string
  middle_name: string | null
  last_name: string
  email: string
  applicant_id: string | null
  application?: {
    application_no: string
    status: 'Pending' | 'Approved' | 'Rejected' | 'Hired'
    date_applied: string | null
    /** Present only for Rejected applications. */
    remarks: string | null
  } | null
}

interface ApiResponse<T> {
  success: boolean
  data: T
  error?: string
}

export async function fetchMyProfile(): Promise<ApplicantProfile | null> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/me`, { headers })
  if (!res.ok) {
    if (res.status === 401) return null
    throw new Error(`Failed to fetch profile: ${res.status}`)
  }
  const body = await res.json() as ApiResponse<ApplicantProfile | null>
  return body.data
}

/** A current document of the signed-in applicant, with its HR review state. */
export interface MyApplicationDocument {
  id: string
  document_name: string
  original_filename: string
  uploaded_at: string
  review_status: 'Submitted' | 'Verified' | 'Rejected' | 'Superseded'
  rejection_reason: string | null
  reviewed_at: string | null
}

export async function fetchMyDocuments(): Promise<MyApplicationDocument[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/me/documents`, { headers })
  const body = await res.json().catch(() => null) as ApiResponse<MyApplicationDocument[]> | null
  if (!res.ok || !body?.success) throw new Error(body?.error || `Failed to load documents: ${res.status}`)
  return body.data ?? []
}

export interface SubmitApplicationRequest {
  profile: {
    first_name: string
    middle_name?: string | null
    last_name: string
  }
  personal_information: PersonalInformation
  legal_information: LegalInformation
  educational_background: EducationalBackground[]
  employment_history: EmploymentHistory[]
  documents: DocumentEntry[]
}

export interface SubmitApplicationResponse {
  success: boolean
  message: string
  applicant_id: string
  application_no: string
  status: string
  submitted_at: string
}

export async function submitApplication(
  payload: SubmitApplicationRequest
): Promise<SubmitApplicationResponse> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/submit-application`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  const body = await res.json() as ApiResponse<SubmitApplicationResponse>
  if (!res.ok) {
    throw new Error(body.error || 'Submission failed')
  }
  return body.data
}

export interface UploadFileResult {
  fileAssetId: string
  signedUrl: string
}

/** Replace one of the applicant's own Rejected documents with an uploaded file (draft flow). */
export async function replaceRejectedDocument(documentId: string, fileAssetId: string): Promise<void> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/me/documents/${encodeURIComponent(documentId)}/replace`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ file_asset_id: fileAssetId }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.success) throw new Error(body?.error || `Replacement failed (${res.status})`)
}

export async function uploadFile(file: File, documentName: string): Promise<UploadFileResult> {
  const token = await getAccessToken()
  const formData = new FormData()
  formData.append('file', file)
  if (documentName) formData.append('document_name', documentName)

  const res = await fetch(`${API_BASE}/applicants/upload`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  })
  const body = await res.json() as ApiResponse<UploadFileResult>
  if (!res.ok) {
    throw new Error(body.error || 'Upload failed')
  }
  return body.data
}

// --- US-3.4 HR Staff application review -------------------------------------

export type ApplicationStatus = 'Pending' | 'Approved' | 'Rejected' | 'Hired'

export interface ReviewProfileSummary {
  id: string
  first_name: string
  middle_name: string | null
  last_name: string
}

export interface ApplicationReviewListItem {
  id: string
  application_no: string
  status: ApplicationStatus
  date_applied: string
  remarks: string | null
  created_at: string
  profile: ReviewProfileSummary
  document_count: number
}

export interface ReviewDocument {
  id: string
  applicant_id: string
  requirement_id: string | null
  file_asset_id: string | null
  category: 'Government' | 'Clearance' | 'Education' | 'Identity'
  document_name: string
  original_filename: string
  file_type: string | null
  file_size: number | null
  uploaded_at: string
  preview_url: string | null
  review_status?: 'Submitted' | 'Verified' | 'Rejected' | 'Superseded'
  rejection_reason?: string | null
  reviewed_at?: string | null
}

export interface ApplicationReviewDetail {
  id: string
  profile_id: string
  application_no: string
  status: ApplicationStatus
  date_applied: string
  remarks: string | null
  profile: ReviewProfileSummary
  personal_information: PersonalInformation | null
  legal_information: LegalInformation | null
  educational_background: (EducationalBackground & { id: string })[]
  employment_history: (EmploymentHistory & { id: string })[]
  documents: ReviewDocument[]
  stage_history: {
    stage: string
    started_at: string
    completed_at: string | null
    remarks: string | null
  }[]
}

/** Correction payload — each present section replaces that section's data. */
export interface ApplicationCorrectionPayload {
  profile?: { first_name: string; middle_name?: string | null; last_name: string }
  personal_information?: PersonalInformation
  legal_information?: LegalInformation
  educational_background?: Array<EducationalBackground & { id?: string }>
  employment_history?: Array<EmploymentHistory & { id?: string }>
}

export interface EducationLevelOption {
  value: EducationLevel
  label: string
}

export const EDUCATION_LEVELS: EducationLevelOption[] = [
  { value: 'Elementary', label: 'Elementary' },
  { value: 'Junior High School', label: 'Junior High School' },
  { value: 'Senior High School', label: 'Senior High School' },
  { value: 'College', label: 'College' },
  { value: 'Masters', label: 'Masters' },
  { value: 'Doctorate', label: 'Doctorate' },
]

/** List applications in the HR review queue (search + status filter). */
export async function fetchApplicationQueue(params: {
  status?: string
  search?: string
  limit?: number
  offset?: number
} = {}): Promise<{ success: boolean; data?: { data: ApplicationReviewListItem[]; count: number | null }; error?: string }> {
  const headers = await authHeaders()
  const url = new URL(`${API_BASE}/applicants/review`, window.location.origin)
  if (params.status) url.searchParams.set('status', params.status)
  if (params.search) url.searchParams.set('search', params.search)
  if (params.limit) url.searchParams.set('limit', String(params.limit))
  if (params.offset) url.searchParams.set('offset', String(params.offset))
  const res = await fetch(url.toString(), { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Fetch one application's full record for the review view. */
export async function fetchApplicationForReview(
  applicantId: string
): Promise<{ success: boolean; data?: ApplicationReviewDetail; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/review/${encodeURIComponent(applicantId)}`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Correct an application's submitted data during review (audited server-side). */
export async function updateApplicationData(
  applicantId: string,
  payload: ApplicationCorrectionPayload
): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/review/${encodeURIComponent(applicantId)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true }
}

/** Approve or reject an application (audited; notifies the applicant). */
/** HR Staff: reject one current document of a pending application with a reason. */
export async function rejectApplicationDocument(
  applicantId: string,
  documentId: string,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(
    `${API_BASE}/applicants/review/${encodeURIComponent(applicantId)}/documents/${encodeURIComponent(documentId)}/reject`,
    { method: 'POST', headers, body: JSON.stringify({ reason }) }
  )
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    return { success: false, error: data?.code || data?.error || `Request failed (${res.status})` }
  }
  return { success: true }
}

export async function decideApplication(
  applicantId: string,
  decision: 'Approved' | 'Rejected',
  remarks?: string | null
): Promise<{ success: boolean; data?: { application_no: string; status: ApplicationStatus }; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/review/${encodeURIComponent(applicantId)}/decision`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ decision, remarks: remarks ?? null }),
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}
