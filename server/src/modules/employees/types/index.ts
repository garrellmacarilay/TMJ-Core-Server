// Employee module types — US-2.1 View Worker Information & Deployment Records
// Deployed workers (role: Employee) view their own records only. All queries
// are scoped to the caller's profile_id and enforced by RLS on the
// underlying tables.

export interface EmployeeRecord {
  id: string
  profile_id: string
  applicant_id: string | null
  position_id: string | null
  employee_no: string
  employment_status: 'Trainee' | 'Regular'
  atm_account_no: string | null
  vaccine: string | null
  hired_at: string | null
  created_at: string
  updated_at: string | null
}

export interface PersonalInformation {
  id: string
  profile_id: string
  birth_date: string | null
  birth_place: string | null
  gender: string | null
  civil_status: string | null
  citizenship: string | null
  religion: string | null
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
  number_of_children: number | null
  language: string | null
  emergency_contact: string | null
  emergency_contact_address: string | null
  emergency_contact_number: string | null
  emergency_contact_relationship: string | null
}

export interface GovernmentIdentifiers {
  id: string
  employee_id: string
  sss_number: string | null
  philhealth_number: string | null
  pagibig_number: string | null
  tin_number: string | null
}

export interface EducationalBackground {
  id: string
  employee_id: string
  level: string
  school: string | null
  course: string | null
  from_year: number | null
  to_year: number | null
  graduated: boolean
}

export interface EmploymentHistory {
  id: string
  employee_id: string
  company_name: string
  start_date: string | null
  end_date: string | null
  reason_for_leaving: string | null
}

export interface Deployment {
  id: string
  employee_id: string
  company_id: string
  company_name: string | null
  created_by: string | null
  position: string | null
  department: string | null
  contract_start: string | null
  contract_end: string | null
  status: 'Trainee' | 'Regular' | 'Ended'
}

export interface EmployeeRequirement {
  id: string
  employee_id: string
  requirement_id: string
  requirement_name: string
  category: string | null
  status: 'Pending' | 'Submitted' | 'Verified' | 'Rejected' | 'Expired'
  issue_date: string | null
  expiration_date: string | null
  verified_at: string | null
  remarks: string | null
}

export interface WorkerNotification {
  id: string
  sender_id: string | null
  receiver_id: string
  title: string
  message: string
  type: string
  is_read: boolean
  created_at: string
}

export interface WorkerDashboardData {
  profile: {
    id: string
    first_name: string
    middle_name: string | null
    last_name: string
    email: string
  } | null
  employee: EmployeeRecord | null
  personal_information: PersonalInformation | null
  government_identifiers: GovernmentIdentifiers | null
  educational_background: EducationalBackground[]
  employment_history: EmploymentHistory[]
  deployment: Deployment | null
  requirements: EmployeeRequirement[]
  notifications: WorkerNotification[]
}