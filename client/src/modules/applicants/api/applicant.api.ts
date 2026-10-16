import { supabase } from '@/shared/config/supabase'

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
}

export async function fetchMyProfile(): Promise<ApplicantProfile | null> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/applicants/me`, { headers })
  if (!res.ok) {
    if (res.status === 401) return null
    throw new Error(`Failed to fetch profile: ${res.status}`)
  }
  return res.json()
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
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Submission failed')
  }
  return data
}

export interface UploadFileResult {
  fileAssetId: string
  signedUrl: string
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
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.error || 'Upload failed')
  }
  return data
}

export type {
  PersonalInformation,
  LegalInformation,
  EducationalBackground,
  EmploymentHistory,
  DocumentEntry,
} from '../types'