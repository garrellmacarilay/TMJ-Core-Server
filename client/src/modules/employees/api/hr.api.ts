import { supabase } from '@/shared/config/supabase'
import type { EducationalBackground, EmploymentHistory, GovernmentIdentifiers, PersonalInformation } from '../types'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

/**
 * Fetch the authenticated session's access token for Bearer auth.
 */
async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

/** Headers with the caller's Bearer token so server-side RBAC + RLS apply. */
async function authHeaders(): Promise<HeadersInit> {
  const token = await getAccessToken()
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export interface HrProfileSummary {
  id: string
  first_name: string
  middle_name: string | null
  last_name: string
  /** profile_status enum ('Active' | 'Inactive' | 'Suspended') — present since
   *  the US-3.9 master-list change to listDeploymentRecords. */
  status?: string | null
  facebook_id?: string | null
}

/** Derived compliance badge — computed on read by the server from the
 *  requirement summary; no stored compliance column exists (the
 *  `compliance_status` trigger design is an open issue). */
export type ComplianceBadge = 'Compliant' | 'Pending' | 'At Risk' | 'Failed'

export interface HrRequirementSummary {
  total: number
  verified: number
  submitted: number
  missing: number
  expired: number
  /** Documents expiring within the 30-day lapse window and not yet Expired. */
  expiring_soon: number
}

export interface HrDeploymentRecord {
  id: string
  employee_id: string
  employee_no: string
  employment_status: 'Trainee' | 'Regular'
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
  archived_at?: string | null
  archive_reason?: string | null
  archived_by_name?: string | null
}

export interface HrDeploymentRecordWithRequirements extends HrDeploymentRecord {
  requirements: HrRequirementSummary
  compliance: ComplianceBadge
}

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

export interface HrDeploymentDetail extends HrDeploymentRecord {
  government_identifiers: {
    sss_number: string | null
    philhealth_number: string | null
    pagibig_number: string | null
    tin_number: string | null
  } | null
  personal_information: {
    birth_date: string | null
    birth_place: string | null
    gender: string | null
    civil_status: string | null
    citizenship: string | null
    address: string | null
    contact_number: string | null
    father_name: string | null
    mother_name: string | null
    emergency_contact: string | null
    emergency_contact_number: string | null
  } | null
  requirements: HrRequirementStatus[]
  audit: AuditLogRow[]
}

export interface HrReferenceData {
  companies: { id: string; company_name: string }[]
  positions: { id: string; name: string }[]
  requirements: {
    id: string
    name: string
    validity_days: number | null
    category: string | null
    category_type: string | null
  }[]
}

/** Result shape for the employee list endpoint. */
export interface FetchHrRecordsResult {
  success: boolean
  data?: {
    data: HrDeploymentRecordWithRequirements[]
    count: number | null
  }
  error?: string
}

/**
 * Fetch the list of deployment records for HR management:
 *  - searchable by worker name, employee number, department, or position
 *  - filterable by employment status, client factory, and derived
 *    compliance badge (US-4.3)
 *  - paginated via limit/offset
 *
 * Each row includes a requirement summary (complete vs missing) and contract
 * dates so HR can triage compliance risk at a glance.
 */
export async function fetchHrRecords(params: {
  search?: string
  status?: string
  company_id?: string
  /** US-4.3: derived compliance badge filter (Compliant/Pending/At Risk/Failed). */
  compliance?: ComplianceBadge
  /** true: archived workers only; default excludes them. */
  archived?: boolean
  limit?: number
  offset?: number
} = {}): Promise<FetchHrRecordsResult> {
  const headers = await authHeaders()
  const url = new URL(`${API_BASE}/employees`, window.location.origin)
  if (params.search) url.searchParams.set('search', params.search)
  if (params.status) url.searchParams.set('status', params.status)
  if (params.company_id) url.searchParams.set('company_id', params.company_id)
  if (params.compliance) url.searchParams.set('compliance', params.compliance)
  if (params.archived) url.searchParams.set('archived', 'true')
  if (params.limit) url.searchParams.set('limit', String(params.limit))
  if (params.offset) url.searchParams.set('offset', String(params.offset))

  const res = await fetch(url.toString(), { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

// ---------------------------------------------------------------------------
// US-4.2: Automated Enterprise Compliance Monitoring
// ---------------------------------------------------------------------------

/** Enterprise-wide compliance rollup returned by the overview endpoint. */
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

/**
 * Fetch the enterprise compliance overview (US-4.2): every worker's derived
 * compliance badge plus the rollup totals for the dashboard KPI cards. All
 * values are computed on read by the server from `employee_requirements` —
 * refetching after any requirement mutation picks up the new badges
 * automatically (see useUpdateHrRequirement's query invalidation).
 */
export async function fetchComplianceOverview(params: {
  search?: string
  status?: string
  company_id?: string
  limit?: number
  offset?: number
} = {}): Promise<{ success: boolean; data?: ComplianceOverview; error?: string }> {
  const headers = await authHeaders()
  const url = new URL(`${API_BASE}/employees/compliance/overview`, window.location.origin)
  if (params.search) url.searchParams.set('search', params.search)
  if (params.status) url.searchParams.set('status', params.status)
  if (params.company_id) url.searchParams.set('company_id', params.company_id)
  if (params.limit) url.searchParams.set('limit', String(params.limit))
  if (params.offset) url.searchParams.set('offset', String(params.offset))

  const res = await fetch(url.toString(), { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

// ---------------------------------------------------------------------------
// US-4.4: Persistent Compliance Alerts for Management
// ---------------------------------------------------------------------------

/** One itemized persistent alert: a document expiring in the critical 14–30
 *  day band. Alert state is derived on read by the server from
 *  `employee_requirements` — there is no stored alert table (the
 *  `compliance_status` trigger design is an open issue), so an alert stays
 *  active exactly as long as the underlying requirement is unresolved. */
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
  /** Reconciled client-side: true when the alert has persisted across
   *  refetches without resolution (escalation tracking). */
  escalated: boolean
}

/** Result shape for the persistent-alerts endpoint. */
export interface ComplianceAlertsResult {
  alerts: ComplianceAlert[]
  unresolved_count: number
  escalated_count: number
  total_workers: number
  workers_with_active_alerts: number
}

/**
 * Fetch the itemized persistent compliance alerts (US-4.4): every document
 * expiring within the critical 14–30 day band. Alerts are computed on read —
 * refetching after a requirement-status mutation picks up the new state
 * automatically.
 */
export async function fetchComplianceAlerts(params: {
  search?: string
  status?: string
  company_id?: string
  limit?: number
  offset?: number
} = {}): Promise<{ success: boolean; data?: ComplianceAlertsResult; error?: string }> {
  const headers = await authHeaders()
  const url = new URL(`${API_BASE}/employees/compliance/alerts`, window.location.origin)
  if (params.search) url.searchParams.set('search', params.search)
  if (params.status) url.searchParams.set('status', params.status)
  if (params.company_id) url.searchParams.set('company_id', params.company_id)
  if (params.limit) url.searchParams.set('limit', String(params.limit))
  if (params.offset) url.searchParams.set('offset', String(params.offset))

  const res = await fetch(url.toString(), { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

// ---------------------------------------------------------------------------
// US-4.5: HR Manager Analytics Dashboard
// ---------------------------------------------------------------------------

/** One bar of the department / client drill-down charts. */
export interface AnalyticsDrilldownBucket {
  name: string
  worker_count: number
}

/** One point of the churn/retention trend (last 3 calendar months). */
export interface AnalyticsMonthlyTrend {
  month: string
  contracts_ended: number
  active_workers: number
}

/** One upcoming contract renewal (contract ending 30–60 days out). */
export interface AnalyticsUpcomingRenewal {
  employee_id: string
  employee_no: string
  worker_name: string
  company_name: string | null
  contract_end: string
  days_remaining: number
}

/** One row of the recent-history audit feed. */
export interface AnalyticsAuditEntry {
  id: string
  profile_id: string | null
  module: string
  action: 'Create' | 'Update' | 'Delete' | 'Login' | 'Generate'
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
  actor?: { id: string; first_name: string; middle_name: string | null; last_name: string } | null
}

/** The full analytics dashboard payload (US-4.5). Every metric is derived on
 *  read by the server — refetching after any HR mutation refreshes it. */
export interface AnalyticsDashboard {
  total_workers: number
  active_workers: number
  total_active_factories: number
  urgent_alerts: number
  department_drilldown: AnalyticsDrilldownBucket[]
  client_drilldown: AnalyticsDrilldownBucket[]
  churn_retention: AnalyticsMonthlyTrend[]
  upcoming_renewals: AnalyticsUpcomingRenewal[]
  recent_history: AnalyticsAuditEntry[]
}

/**
 * Fetch the HR analytics dashboard (US-4.5): Total Active Headcount, Active
 * Factories, Urgent Alerts, drill-down charts, churn/retention trend,
 * upcoming renewals, and the recent-history audit feed. Derived on read —
 * mutations elsewhere (invalidated by their own hooks) refresh this on the
 * next fetch.
 */
export async function fetchAnalyticsDashboard(): Promise<{ success: boolean; data?: AnalyticsDashboard; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/analytics`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Fetch the Agency Owner-only Contract Renewals drill-down. */
export async function fetchOwnerContractRenewals(): Promise<{ success: boolean; data?: AnalyticsUpcomingRenewal[]; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/contract-renewals`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Fetch a single employee's full deployment record (detail view). */
export async function fetchHrRecord(id: string): Promise<{ success: boolean; data?: HrDeploymentDetail; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(id)}`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Fetch reference data for the create/edit form. */
export async function fetchHrReference(): Promise<{ success: boolean; data?: HrReferenceData; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/reference`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Create a new deployment record. */
export async function createHrRecord(payload: {
  employee_no: string
  employment_status: 'Trainee' | 'Regular'
  company_id: string
  position?: string
  department?: string
  contract_start?: string | null
  contract_end?: string | null
}): Promise<{ success: boolean; data?: { employee_id: string }; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Update an employee's deployment record. */
export async function updateHrRecord(
  id: string,
  payload: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(id)}`, {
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

async function sendHrMutation<T = unknown>(path: string, method: 'PATCH' | 'POST', body?: unknown): Promise<T> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || data?.success === false) throw new Error(data?.error || data?.message || `Request failed (${res.status})`)
  return data?.data as T
}

/** Archive a worker (soft, history-preserving). A reason is required. */
export function archiveHrRecord(id: string, reason: string) {
  return sendHrMutation(`${encodeURIComponent(id)}/archive`, 'PATCH', { reason })
}

/** Restore an archived worker. */
export function restoreHrRecord(id: string) {
  return sendHrMutation(`${encodeURIComponent(id)}/restore`, 'PATCH')
}

export interface ContractExtension {
  id: string
  deployment_id: string
  previous_contract_end: string
  new_contract_end: string
  reason: string
  extended_at: string
  extender: { first_name: string; last_name: string } | null
}

/** Extend the worker's current contract; the server records the history row. */
export function extendHrContract(id: string, newContractEnd: string, reason: string) {
  return sendHrMutation<{ previous_contract_end: string; new_contract_end: string }>(
    `${encodeURIComponent(id)}/contract-extensions`, 'POST', { new_contract_end: newContractEnd, reason },
  )
}

export async function fetchContractExtensions(id: string): Promise<ContractExtension[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(id)}/contract-extensions`, { headers })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.success) throw new Error(data?.error || `Request failed (${res.status})`)
  return data.data ?? []
}

/** Update the compliance status of a single requirement. */
export async function updateHrRequirement(
  employeeId: string,
  requirementId: string,
  payload: {
    status: string
    issue_date?: string | null
    expiration_date?: string | null
    remarks?: string | null
    verified_by?: string | null
  }
): Promise<{ success: boolean; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/requirements/${encodeURIComponent(requirementId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true }
}

// ---------------------------------------------------------------------------
// US-3.5: Trainee / Regular ID template generation
// ---------------------------------------------------------------------------

export type IdCardType = 'Trainee' | 'Regular'

/** Auto-populated ID payload returned by the preview endpoint — the same
 *  data the server renders into the exported PDF. */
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
  issued_date: string
  valid_until: string
  contract_period: string | null
  date_hired: string | null
  emergency_contact: string | null
  emergency_contact_number: string | null
  address: string | null
  tin_number: string | null
  verification_note: string
}

/** Fetch the auto-populated ID payload for the live preview. */
export async function fetchIdCardPreview(
  employeeId: string
): Promise<{ success: boolean; data?: IdCardData; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/id-card`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/**
 * Generate the ID PDF for a worker. The server records the generation event
 * in the audit trail and the `generated_documents` registry before responding,
 * so a success means the event is already logged. Returns the PDF bytes.
 */
export async function generateIdCardPdf(
  employeeId: string
): Promise<{ success: boolean; blob?: Blob; filename?: string; error?: string }> {
  const token = await getAccessToken()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/id-card`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!res.ok) {
    // Error responses are JSON envelopes; PDF successes are binary.
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      message = data?.error || data?.message || message
    } catch {
      // non-JSON error body — keep the generic message
    }
    return { success: false, error: message }
  }
  const blob = await res.blob()
  const disposition = res.headers.get('Content-Disposition') || ''
  const match = /filename="([^"]+)"/.exec(disposition)
  return { success: true, blob, filename: match?.[1] }
}

// ---------------------------------------------------------------------------
// US-3.6: Certificate of Employment generation
// ---------------------------------------------------------------------------

export interface CoeData {
  employee_id: string
  employee_no: string
  full_name: string
  position: string | null
  department: string | null
  company_name: string | null
  date_hired: string | null
  status: 'Trainee' | 'Regular'
  contract_period: string | null
  issued_date: string
  verification_note: string
}

/** Fetch the auto-populated COE payload for the live preview. */
export async function fetchCoePreview(
  employeeId: string
): Promise<{ success: boolean; data?: CoeData; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/coe`, { headers })
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/**
 * Generate the COE PDF for a worker. The server records the generation event
 * in the audit trail and the `generated_documents` registry before responding,
 * so a success means the event is already logged.
 */
export async function generateCoePdf(
  employeeId: string
): Promise<{ success: boolean; blob?: Blob; filename?: string; error?: string }> {
  const token = await getAccessToken()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/coe`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      message = data?.error || data?.message || message
    } catch {
      // non-JSON error body
    }
    return { success: false, error: message }
  }
  const blob = await res.blob()
  const disposition = res.headers.get('Content-Disposition') || ''
  const match = /filename="([^"]+)"/.exec(disposition)
  return { success: true, blob, filename: match?.[1] }
}

// ---------------------------------------------------------------------------
// US-3.9: Master List Management
// ---------------------------------------------------------------------------

export interface EmployeeMasterRow {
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

export type EmployeeSortColumn =
  | 'employee_no'
  | 'full_name'
  | 'company_name'
  | 'employment_status'
  | 'contract_end'
  | 'created_at'

export interface ClientMasterRow {
  id: string
  company_name: string
  manager_name: string | null
  address: string | null
  contact_person: string | null
  contact_number: string | null
  created_at: string
  active_workers: number
  total_workers: number
  /** Set while HR Staff's deletion request waits for the HR Manager. Deleted factories are not returned. */
  deletion_requested_at: string | null
  deletion_reason: string | null
  deletion_requested_by_name: string | null
}

export type ClientSortColumn =
  | 'company_name'
  | 'active_workers'
  | 'total_workers'
  | 'created_at'

export interface MasterListResult<T> {
  data: T[]
  count: number | null
}

function buildMasterQuery(base: string, params: Record<string, string | number | undefined>): string {
  const url = new URL(base, window.location.origin)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value))
  }
  return url.toString()
}

/** Fetch the Employee Master List (US-3.9): every employee + latest deployment,
 *  server-side sorted/searched. */
export async function fetchEmployeeMaster(params: {
  search?: string
  status?: string
  company_id?: string
  sort?: EmployeeSortColumn
  direction?: 'asc' | 'desc'
  limit?: number
  offset?: number
} = {}): Promise<{ success: boolean; data?: MasterListResult<EmployeeMasterRow>; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(
    buildMasterQuery(`${API_BASE}/employees/master/employees`, {
      search: params.search,
      status: params.status,
      company_id: params.company_id,
      sort: params.sort,
      direction: params.direction,
      limit: params.limit,
      offset: params.offset,
    }),
    { headers }
  )
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}

/** Fetch the Client/Factory Master List (US-3.9) with worker rollups. */
export async function fetchClientMaster(params: {
  search?: string
  sort?: ClientSortColumn
  direction?: 'asc' | 'desc'
  limit?: number
  offset?: number
} = {}): Promise<{ success: boolean; data?: MasterListResult<ClientMasterRow>; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(
    buildMasterQuery(`${API_BASE}/employees/master/companies`, {
      search: params.search,
      sort: params.sort,
      direction: params.direction,
      limit: params.limit,
      offset: params.offset,
    }),
    { headers }
  )
  const data = await res.json()
  if (!res.ok) {
    return { success: false, error: data?.error || data?.message || `Request failed (${res.status})` }
  }
  return { success: true, data: data.data }
}


// ---------------------------------------------------------------------------
// Client factory / position catalogue (HR Staff, catalog:manage)
// ---------------------------------------------------------------------------

export interface ClientCompanyInput {
  company_name: string
  manager_name?: string | null
  address?: string | null
  contact_person?: string | null
  contact_number?: string | null
}

export interface CatalogPosition {
  id: string
  name: string
  description: string | null
  active: boolean
}

export interface PositionInput {
  name?: string
  description?: string | null
  active?: boolean
}

export function createClientCompany(input: ClientCompanyInput) {
  return sendHrMutation('catalog/companies', 'POST', input)
}

export function updateClientCompany(id: string, input: Partial<ClientCompanyInput>) {
  return sendHrMutation(`catalog/companies/${encodeURIComponent(id)}`, 'PATCH', input)
}

/** HR Staff request or cancel a factory deletion; the HR Manager approves, rejects or deletes. */
export type FactoryDeletionAction = 'request' | 'cancel' | 'approve' | 'reject' | 'delete'

/** `reason` is required for request and delete, and not accepted otherwise. */
export function manageFactoryDeletion(id: string, action: FactoryDeletionAction, reason?: string) {
  return sendHrMutation(
    `master/companies/${encodeURIComponent(id)}/deletion/${action}`, 'POST', reason === undefined ? undefined : { reason },
  )
}

export async function fetchCatalogPositions(): Promise<CatalogPosition[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/catalog/positions`, { headers })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.success) throw new Error(data?.error || `Request failed (${res.status})`)
  return data.data ?? []
}

export function createPosition(input: PositionInput & { name: string }) {
  return sendHrMutation('catalog/positions', 'POST', input)
}

export function updatePosition(id: string, input: PositionInput) {
  return sendHrMutation(`catalog/positions/${encodeURIComponent(id)}`, 'PATCH', input)
}

// ---------------------------------------------------------------------------
// US-3.8: Dispatch Slip issuance
// ---------------------------------------------------------------------------

/** Fields the server returns for the printed slip (TMJ's paper Dispatch Slip). */
export interface DispatchSlipData {
  company_name: string | null
  company_address: string | null
  company_manager: string | null
  worker_name: string | null
  position: string | null
}

/**
 * Record a Dispatch Slip issuance in the audit trail and get the slip's fields.
 * The client prints the 58mm slip only after this succeeds, so every printed
 * slip is logged.
 */
export const recordDispatchSlipIssued = (employeeId: string) =>
  issueDispatchDocument<DispatchSlipData>(employeeId, 'dispatch-slip')

/** US-3.7: fields of the legal-size Dispatch Form (TMJ's paper personal data sheet). */
export interface DispatchFormData {
  employee_no: string
  full_name: string
  personal_information: Omit<PersonalInformation, 'id' | 'profile_id'> | null
  government_identifiers: Pick<GovernmentIdentifiers, 'sss_number' | 'philhealth_number' | 'pagibig_number' | 'tin_number'> | null
  educational_background: Array<Pick<EducationalBackground, 'level' | 'school' | 'course' | 'from_year' | 'to_year' | 'graduated'>>
  employment_history: Array<Pick<EmploymentHistory, 'company_name' | 'start_date' | 'end_date' | 'reason_for_leaving'>>
}

export interface StaffRecordData extends DispatchFormData {
  profile: Pick<HrProfileSummary, 'first_name' | 'middle_name' | 'last_name'>
  deployment: (Pick<HrDeploymentRecord, 'id' | 'company_id' | 'position' | 'department' | 'contract_start' | 'contract_end' | 'employment_status' | 'status'> & { hired_at: string | null; company?: { company_name: string } | null }) | null
  educational_background: Array<Omit<EducationalBackground, 'employee_id'>>
  employment_history: Array<Omit<EmploymentHistory, 'employee_id'>>
}

/** Only the Staff editor needs source row IDs and the current deployment. */
export function fetchDispatchForm(employeeId: string, edit: true): Promise<StaffRecordData>
export function fetchDispatchForm(employeeId: string): Promise<DispatchFormData>
export async function fetchDispatchForm(employeeId: string, edit = false): Promise<DispatchFormData> {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/dispatch-form${edit ? '?edit=true' : ''}`, { headers, cache: 'no-store' })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.data) throw new Error(body?.error || body?.message || `Request failed (${res.status})`)
  if (edit && !body.data.profile) throw new Error('The record editor is unavailable.')
  return body.data
}

export async function saveStaffRecord(employeeId: string, changes: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/staff-record`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify(changes),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.success) throw new Error(body?.error || 'Unable to save this record.')
}

/** Log a Dispatch Form generation in the audit trail and get its fields; print only after this succeeds. */
export const recordDispatchFormIssued = (employeeId: string) =>
  issueDispatchDocument<DispatchFormData>(employeeId, 'dispatch-form')

async function issueDispatchDocument<T>(
  employeeId: string,
  document: 'dispatch-slip' | 'dispatch-form'
): Promise<{ success: boolean; data?: T; error?: string }> {
  const token = await getAccessToken()
  const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employeeId)}/${document}`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (res.ok) return { success: true, data: (await res.json()).data }
  let message = `Request failed (${res.status})`
  try {
    const data = await res.json()
    message = data?.error || data?.message || message
  } catch {
    // non-JSON error body — keep the generic message
  }
  return { success: false, error: message }
}
