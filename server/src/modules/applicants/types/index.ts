// Applicant module types — US-1.1 Online Application Portal intake.

export type EducationLevel =
  | 'Elementary'
  | 'Junior High School'
  | 'Senior High School'
  | 'College'
  | 'Masters'
  | 'Doctorate'

export type ApplicationStatus = 'Pending' | 'Approved' | 'Rejected' | 'Hired'

export interface PersonalInformation {
  id: string
  profile_id: string
  birth_date: string | null
  birth_place: string | null
  gender: string | null
  civil_status: string | null
  citizenship: string | null
  religion: string | null
  blood_type: string | null
  height: number | null
  weight: number | null
  address: string | null
  contact_number: string | null
  father_name: string | null
  father_occupation: string | null
  mother_name: string | null
  mother_occupation: string | null
  spouse_name: string | null
  spouse_birthdate: string | null
  spouse_birthplace: string | null
  spouse_occupation: string | null
  number_of_children: number
  language: string | null
  other_trainings_certifications: string | null
  emergency_contact: string | null
  emergency_contact_address: string | null
  emergency_contact_number: string | null
  emergency_contact_relationship: string | null
}

export interface ApplicantLegalInformation {
  id: string
  applicant_id: string
  sss_number: string | null
  pagibig_number: string | null
  philhealth_number: string | null
  tin_number: string | null
}

export interface ApplicantEducationalBackground {
  id: string
  applicant_id: string
  level: EducationLevel
  school: string | null
  course: string | null
  from_year: number | null
  to_year: number | null
  graduated: boolean
}

export interface ApplicantEmploymentHistory {
  id: string
  applicant_id: string
  company_name: string
  start_date: string | null
  end_date: string | null
  reason_for_leaving: string | null
}

export interface ApplicantDocument {
  id: string
  applicant_id: string
  requirement_id: string | null
  file_asset_id: string | null
  category: 'Government' | 'Clearance' | 'Education' | 'Identity'
  document_name: string
  original_filename: string
  file_type: string | null
  file_size: number | null
  bucket: string | null
  storage_path: string | null
  uploaded_at: string
  is_current?: boolean
  review_status?: 'Submitted' | 'Verified' | 'Rejected' | 'Superseded'
  rejection_reason?: string | null
  reviewed_at?: string | null
}

export interface ApplicantStageHistory {
  id: string
  applicant_id: string
  stage: string
  started_at: string
  completed_at: string | null
  remarks: string | null
}

export interface Applicant {
  id: string
  profile_id: string
  application_no: string
  status: ApplicationStatus
  date_applied: string
  remarks: string | null
}

export interface ApplicantProfile {
  id: string
  first_name: string
  middle_name: string | null
  last_name: string
  email: string
  applicant_id?: string | null
  /** The applicant's own submitted application, if any. */
  application?: {
    application_no: string
    status: ApplicationStatus
    date_applied: string | null
    remarks: string | null
  } | null
}

// --- US-3.4 HR Staff application review -------------------------------------

/** A row in the HR application-review queue list. */
export interface ApplicationReviewListItem {
  id: string
  application_no: string
  status: ApplicationStatus
  date_applied: string
  remarks: string | null
  created_at: string
  profile: {
    id: string
    first_name: string
    middle_name: string | null
    last_name: string
  }
  document_count: number
}

/** A document uploaded with the application, enriched with a signed preview
 *  URL when the backing file asset can be resolved. */
export interface ApplicantDocumentWithPreview extends ApplicantDocument {
  preview_url: string | null
}

/** Full application record for the HR review view. */
export interface ApplicationReviewDetail {
  id: string
  profile_id: string
  application_no: string
  status: ApplicationStatus
  date_applied: string
  remarks: string | null
  profile: {
    id: string
    first_name: string
    middle_name: string | null
    last_name: string
  }
  personal_information: PersonalInformation | null
  legal_information: ApplicantLegalInformation | null
  educational_background: ApplicantEducationalBackground[]
  employment_history: ApplicantEmploymentHistory[]
  documents: ApplicantDocumentWithPreview[]
  stage_history: ApplicantStageHistory[]
}

export type ApplicationReviewDecision = 'Approved' | 'Rejected'

export interface ApplicantFullRecord {
  applicant: Applicant
  profile: ApplicantProfile
  personal_information: PersonalInformation | null
  legal_information: ApplicantLegalInformation | null
  educational_background: ApplicantEducationalBackground[]
  employment_history: ApplicantEmploymentHistory[]
  documents: ApplicantDocument[]
  stage_history: ApplicantStageHistory[]
}

// --- Request shapes --------------------------------------------------------

export interface PersonalInformationInput {
  birth_date?: string | null
  birth_place?: string | null
  gender?: string | null
  civil_status?: string | null
  citizenship?: string | null
  religion?: string | null
  blood_type?: string | null
  height?: number | null
  weight?: number | null
  address?: string | null
  contact_number?: string | null
  father_name?: string | null
  father_occupation?: string | null
  mother_name?: string | null
  mother_occupation?: string | null
  spouse_name?: string | null
  spouse_birthdate?: string | null
  spouse_birthplace?: string | null
  spouse_occupation?: string | null
  number_of_children?: number
  language?: string | null
  other_trainings_certifications?: string | null
  emergency_contact?: string | null
  emergency_contact_address?: string | null
  emergency_contact_number?: string | null
  emergency_contact_relationship?: string | null
}

export interface LegalInformationInput {
  sss_number?: string | null
  pagibig_number?: string | null
  philhealth_number?: string | null
  tin_number?: string | null
}

export interface EducationalBackgroundInput {
  level: EducationLevel
  school?: string | null
  course?: string | null
  from_year?: number | null
  to_year?: number | null
  graduated?: boolean
}

export interface EmploymentHistoryInput {
  company_name: string
  start_date?: string | null
  end_date?: string | null
  reason_for_leaving?: string | null
}

export interface SubmitApplicationRequest {
  profile: {
    first_name: string
    middle_name?: string | null
    last_name: string
  }
  personal_information: PersonalInformationInput
  legal_information: LegalInformationInput
  educational_background: EducationalBackgroundInput[]
  employment_history: EmploymentHistoryInput[]
  documents: Array<{
    category: 'Government' | 'Clearance' | 'Education' | 'Identity'
    document_name: string
    original_filename: string
    file_type?: string | null
    file_size?: number | null
    bucket?: string | null
    storage_path?: string | null
    requirement_id?: string | null
    file_asset_id?: string | null
  }>
}

export interface SubmitApplicationResponse {
  success: boolean
  message: string
  applicant_id: string
  application_no: string
  status: ApplicationStatus
  submitted_at: string
}
