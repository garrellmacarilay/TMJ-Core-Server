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

/** Profile fields returned alongside an employee for HR management views.
 *  `status` is the profile_status enum ('Active' | 'Inactive' | 'Suspended');
 *  archived workers are 'Inactive' (see archiveDeploymentRecord). */
export interface HrProfileSummary {
  id: string
  first_name: string
  middle_name: string | null
  last_name: string
  status?: string | null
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
  archived_at?: string | null
  archive_reason?: string | null
  archived_by_name?: string | null
}

/** Aggregated requirement checklist summary for an employee row.
 *
 * US-4.2 (Automated Enterprise Compliance Monitoring): every count is derived
 * on read from `employee_requirements` — `submitted` is the Submitted count,
 * `expiring_soon` counts documents whose expiration_date falls within the
 * 30-day lapse window and which are not yet Expired. No stored
 * `compliance_status` column or trigger is involved (decided 2026-12-04: it is
 * computed on read — see rules/AGENTS.md); the badge is recomputed on every read
 * and the UI refetches automatically after any requirement mutation.
 */
export interface HrRequirementSummary {
  total: number
  verified: number
  submitted: number
  missing: number
  expired: number
  expiring_soon: number
}

/** Derived compliance badge for a worker, computed on read from the
 *  requirement summary. Kept as a string (not a DB column): `compliance_status`
 *  is computed on read (decided 2026-12-04). */
export type ComplianceBadge = 'Compliant' | 'Pending' | 'At Risk' | 'Failed'

/** A deployment record row joined with its requirement checklist summary and
 *  its derived compliance badge (US-4.2). */
export interface HrDeploymentRecordWithRequirements extends HrDeploymentRecord {
  requirements: HrRequirementSummary
  compliance: ComplianceBadge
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
  /** Client factory address and manager, printed on the Dispatch Slip. */
  company_address: string | null
  company_manager: string | null
  government_identifiers: GovernmentIdentifiers | null
  personal_information: PersonalInformation | null
  requirements: HrRequirementStatus[]
  audit: AuditLogRow[]
}

// ---------------------------------------------------------------------------
// US-3.5: Trainee / Regular ID template generation
// ---------------------------------------------------------------------------

/** Which ID template to render. The server resolves the card variant from the
 *  worker's validated `employment_status`, so callers may pass either value. */
export type IdCardType = 'Trainee' | 'Regular'

/** The auto-populated payload used to render both the live preview and the
 *  exported PDF, so what HR previews is exactly what gets printed. */
export interface IdCardData {
  employee_id: string
  employee_no: string
  card_type: IdCardType
  first_name: string
  middle_name: string | null
  last_name: string
  full_name: string
  position: string | null
  department: string | null
  company_name: string | null
  /** Issue date of the ID (YYYY-MM-DD). */
  issued_date: string
  /** Valid-until date (YYYY-MM-DD). Trainee IDs track the contract end;
   *  Regular IDs are issued for one year. */
  valid_until: string
  /** Contract period shown on the card, or null when no contract dates exist. */
  contract_period: string | null
  date_hired: string | null
  /** Emergency contact line for the card back ("In case of emergency"). */
  emergency_contact: string | null
  emergency_contact_number: string | null
  /** Address line, truncated on the card front. */
  address: string | null
  /** TIN printed on the card back when populated. */
  tin_number: string | null
  /** Agency-wide validity note ("Verified by TMJ"). */
  verification_note: string
}

/** A persisted row in the `generated_documents` registry, returned after
 *  generation so the UI can show what was just created. */
export interface GeneratedDocumentRow {
  id: string
  employee_id: string
  document_type: string
  generated_by: string | null
  created_at: string
}

// ---------------------------------------------------------------------------
// US-3.6: Certificate of Employment (COE) template generation
// ---------------------------------------------------------------------------

/** The auto-populated COE payload used to render both the live preview and the
 *  exported PDF, so what HR previews is exactly what gets printed. */
export interface CoeData {
  employee_id: string
  employee_no: string
  full_name: string
  position: string | null
  department: string | null
  company_name: string | null
  /** The hire date shown on the certificate (YYYY-MM-DD), preferring the
   *  recorded `hired_at` and falling back to the deployment contract start. */
  date_hired: string | null
  /** Employment status as recorded on the validated deployment record. */
  status: 'Trainee' | 'Regular'
  /** Contract period shown under the employment details. */
  contract_period: string | null
  /** Issue date of the certificate (YYYY-MM-DD). */
  issued_date: string
  /** Agency-wide verification note. */
  verification_note: string
}

/** US-3.7: fields of the legal-size Dispatch Form, which mirrors TMJ's paper
 *  personal data sheet. Education and employment history come from the
 *  worker's Online Application. */
export interface DispatchFormData {
  employee_no: string
  full_name: string
  personal_information: Omit<PersonalInformation, 'id' | 'profile_id'> | null
  government_identifiers: Pick<GovernmentIdentifiers, 'sss_number' | 'philhealth_number' | 'pagibig_number' | 'tin_number'> | null
  educational_background: Array<Pick<EducationalBackground, 'level' | 'school' | 'course' | 'from_year' | 'to_year' | 'graduated'>>
  employment_history: Array<Pick<EmploymentHistory, 'company_name' | 'start_date' | 'end_date' | 'reason_for_leaving'>>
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
    email: string | null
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

// ---------------------------------------------------------------------------
// US-3.9: Master List Management
// ---------------------------------------------------------------------------

/** One row of the Employee Master List: the employee identity plus their most
 *  recent deployment assignment. Derived fields (deployment_count, raw
 *  deployment dates) feed sorting and the "Assignments" count column. */
export interface HrEmployeeMasterRow {
  employee_id: string
  employee_no: string
  employment_status: 'Trainee' | 'Regular'
  profile_status: string | null
  full_name: string
  company_id: string | null
  company_name: string | null
  position: string | null
  department: string | null
  contract_start: string | null
  contract_end: string | null
  deployment_status: string | null
  deployment_count: number
  hired_at: string | null
  created_at: string
}

/** Sortable columns for the Employee Master List. Kept server-side so the
 *  sort is authoritative (DB collation, index-backed) rather than a UI sort
 *  over a single 50-row page. */
export type HrEmployeeSortColumn =
  | 'employee_no'
  | 'full_name'
  | 'company_name'
  | 'employment_status'
  | 'contract_end'
  | 'created_at'

export type HrSortDirection = 'asc' | 'desc'

/** One row of the Client/Factory Master List, with worker-count rollups
 *  derived from the `deployment` table. */
export interface HrClientMasterRow {
  id: string
  company_name: string
  manager_name: string | null
  address: string | null
  contact_person: string | null
  contact_number: string | null
  created_at: string
  active_workers: number
  total_workers: number
  /** Set while a deletion request waits for the HR Manager. */
  deletion_requested_at: string | null
  deletion_reason: string | null
  deletion_requested_by_name: string | null
}

export type HrClientSortColumn =
  | 'company_name'
  | 'active_workers'
  | 'total_workers'
  | 'created_at'

/** Result shape for the master-list endpoints. */
export interface HrMasterListResult<T> {
  data: T[]
  count: number | null
}

// ---------------------------------------------------------------------------
// US-4.5: HR Manager Analytics Dashboard
// ---------------------------------------------------------------------------

/** One bar of the department / client drill-down: a bucket and the number of
 *  distinct workers deployed there. Worker counts are DISTINCT per bucket so
 *  a worker with two active assignments is not double-counted. */
export interface AnalyticsDrilldownBucket {
  name: string
  worker_count: number
}

/** One point of the churn/retention trend: a calendar month, the number of
 *  contracts that ended in that month, and the active headcount at the end of
 *  that month. The window is the last 3 months (US-4.5) / 6 months (US-5.1),
 *  always ending at the current month. */
export interface AnalyticsMonthlyTrend {
  month: string
  contracts_ended: number
  active_workers: number
}

/** One upcoming contract renewal: a contract ending 30–60 days out. */
export interface AnalyticsUpcomingRenewal {
  employee_id: string
  employee_no: string
  worker_name: string
  company_name: string | null
  contract_end: string
  days_remaining: number
}

/** One row of the recent-history audit feed: the most recent Create/Update/
 *  Delete actions by HR Staff, with the acting actor's name. */
export interface AnalyticsAuditEntry {
  id: string
  profile_id: string | null
  module: string
  action: 'Create' | 'Update' | 'Delete'
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
  actor: HrProfileSummary | null
}

/** The full analytics dashboard payload for the HR Manager/Admin dashboard.
 *
 * Every metric is derived on read from `employees` / `deployment` /
 * `employee_requirements` / `logs` — there is no stored analytics column, no
 * trigger, and no separate analytics table (`compliance_status` is computed
 * on read, decided 2026-12-04; this module follows the same read-derived
 * discipline as US-4.2/US-4.4). */
export interface AnalyticsDashboard {
  /** Total employees on file (all profile statuses — the roster count). */
  total_workers: number
  /** Employees whose profile status is 'Active' — the live headcount. */
  active_workers: number
  /** Distinct client companies with at least one non-Ended deployment. */
  total_active_factories: number
  /** Workers with at least one Expired requirement or a requirement expiring
   *  within the 30-day lapse window — the "urgent alerts" counter. */
  urgent_alerts: number
  department_drilldown: AnalyticsDrilldownBucket[]
  client_drilldown: AnalyticsDrilldownBucket[]
  churn_retention: AnalyticsMonthlyTrend[]
  upcoming_renewals: AnalyticsUpcomingRenewal[]
  recent_history: AnalyticsAuditEntry[]
}

// ---------------------------------------------------------------------------
// US-4.2: Automated Enterprise Compliance Monitoring
// ---------------------------------------------------------------------------

/** Enterprise-wide compliance rollup returned by the overview endpoint.
 *  Every count is derived on read from `employee_requirements` — no stored
 *  compliance column exists (`compliance_status` is computed on read,
 *  decided 2026-12-04). `expiring_soon` counts documents whose expiration_date is
 *  within the 30-day lapse window and whose status is not yet Expired. */
export interface ComplianceOverview {
  total_workers: number
  compliant: number
  pending: number
  at_risk: number
  failed: number
  submitted_total: number
  missing_total: number
  expired_total: number
  expiring_soon_total: number
  urgent_alerts: number
  rows: HrDeploymentRecordWithRequirements[]
}

// ---------------------------------------------------------------------------
// US-4.4: Persistent Compliance Alerts for Management
// ---------------------------------------------------------------------------

/** One itemized persistent alert: a document expiring in the critical 14–30
 *  day band. Alert state is DERIVED ON READ from `employee_requirements` —
 *  there is no stored alert table (`compliance_status` is computed on read,
 *  decided 2026-12-04), so an alert disappears exactly when the underlying
 *  requirement row stops being in the expiring band (verified, re-issued, or
 *  lapsed). */
export interface ComplianceAlert {
  employee_id: string
  employee_no: string
  worker_name: string
  company_name: string | null
  requirement_id: string
  requirement_name: string
  expiration_date: string
  /** Whole days from today until the expiration date (≥14, <30). */
  days_remaining: number
  /** True when this alert has persisted across refetches without the
   *  underlying requirement being resolved (escalation tracking). Reconciled
   *  client-side from the persistence history — see useComplianceAlerts. */
  escalated: boolean
}

/** Result shape for the persistent-alerts endpoint. */
export interface ComplianceAlertsResult {
  alerts: ComplianceAlert[]
  /** Itemized unresolved alerts — the dashboard badge count. */
  unresolved_count: number
  /** Alerts that have persisted unresolved across refetches. Reconciled
   *  client-side; the server emits 0 and the client computes the real value
   *  against its persistence history. */
  escalated_count: number
  total_workers: number
  workers_with_active_alerts: number
}
