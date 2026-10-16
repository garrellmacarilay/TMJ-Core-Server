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

// HR Staff-facing types — US-3.1 Deployment Records CRUD with audit trail

/** Profile fields returned alongside an employee for HR management views. */
export interface HrProfileSummary {
  id: string
  first_name: string
  middle_name: string | null
  last_name: string
  facebook_id?: string | null
}

/** A single requirement row scoped to a deployment record, with the derived
 *  requirement metadata (name, category, validity) and its current status so HR
 *  can see complete vs missing requirements at a glance. */
export interface HrRequirementStatus {
  id: string
  requirement_id: string
  requirement_name: string
  category: string | null
  category_type: string | null
  validity_days: number | null
  status: 'Pending' | 'Submitted' | 'Verified' | 'Rejected' | 'Expired'
  issue_date: string | null
  expiration_date: string | null
  remarks: string | null
  verified_at: string | null
}

/** A deployment record enriched with the owning employee profile and company. */
export interface HrDeploymentRecord {
  id: string
  employee_id: string
  employee_no: string
  profile: HrProfileSummary | null
  company_id: string
  company_name: string | null
  position: string | null
  department: string | null
  contract_start: string | null
  contract_end: string | null
  status: 'Trainee' | 'Regular' | 'Ended'
  created_by: string | null
  created_at: string
  updated_at: string | null
  employment_status: 'Trainee' | 'Regular'
}

/** Aggregated requirement checklist summary for an employee row. */
export interface HrRequirementSummary {
  total: number
  verified: number
  missing: number
  expired: number
}

/** A deployment record row joined with its requirement checklist summary. */
export interface HrDeploymentRecordWithRequirements extends HrDeploymentRecord {
  requirements: HrRequirementSummary
}

/** Reference data for the create/edit form: companies, positions, requirements. */
export interface ClientCompany {
  id: string
  company_name: string
}

export interface Position {
  id: string
  name: string
}

export interface ReferenceRequirement {
  id: string
  name: string
  validity_days: number | null
  category: string | null
  category_type: string | null
}

/** Audit-log row for a single deployment-record action. */
export interface AuditLogRow {
  id: string
  profile_id: string | null
  module: string
  action: 'Create' | 'Update' | 'Delete' | 'Login' | 'Generate'
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
  actor?: HrProfileSummary | null
}

/** Full detail view of an employee + deployment + requirements, as returned
 *  by the HR detail endpoint. */
export interface HrDeploymentDetail extends HrDeploymentRecord {
  government_identifiers: GovernmentIdentifiers | null
  personal_information: PersonalInformation | null
  requirements: HrRequirementStatus[]
  audit: AuditLogRow[]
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