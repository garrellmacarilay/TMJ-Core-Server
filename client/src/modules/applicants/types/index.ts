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

export interface LegalInformation {
  sss_number?: string | null
  pagibig_number?: string | null
  philhealth_number?: string | null
  tin_number?: string | null
}

export interface EducationalBackground {
  level: EducationLevel
  school?: string | null
  course?: string | null
  from_year?: number | null
  to_year?: number | null
  graduated?: boolean
}

export interface EmploymentHistory {
  company_name: string
  start_date?: string | null
  end_date?: string | null
  reason_for_leaving?: string | null
}

export interface DocumentEntry {
  category: 'Government' | 'Clearance' | 'Education' | 'Identity'
  document_name: string
  original_filename: string
  file_type?: string | null
  file_size?: number | null
  bucket?: string | null
  storage_path?: string | null
  requirement_id?: string | null
  file_asset_id?: string | null
}

export interface ApplicationData {
  personal: PersonalInformation
  legal: LegalInformation
  education: EducationalBackground[]
  employment: EmploymentHistory[]
  documents: DocumentEntry[]
}

export interface ApplicationSubmissionResult {
  success: boolean
  message: string
  applicant_id: string
  application_no: string
  status: ApplicationStatus
  submitted_at: string
}
