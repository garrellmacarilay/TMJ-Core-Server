import type {
  EmployeeRecord,
  PersonalInformation,
  GovernmentIdentifiers,
  EducationalBackground,
  EmploymentHistory,
  Deployment,
  EmployeeRequirement,
  WorkerNotification,
  WorkerDashboardData,
  HrDeploymentRecordWithRequirements,
  HrDeploymentDetail,
  AuditLogRow,
  ClientCompany,
  Position,
  ReferenceRequirement,
  HrRequirementStatus,
  HrEmployeeMasterRow,
  HrEmployeeSortColumn,
  HrClientMasterRow,
  HrClientSortColumn,
  HrSortDirection,
  HrMasterListResult,
  ComplianceOverview,
  ComplianceBadge,
  ComplianceAlertsResult,
  ComplianceAlert,
  AnalyticsDashboard,
  AnalyticsDrilldownBucket,
  AnalyticsMonthlyTrend,
  AnalyticsUpcomingRenewal,
  AnalyticsAuditEntry,
  DispatchFormData,
} from '../types'
import { writeAuditLog } from '../../../shared/utils/audit'
import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import { fetchGovernmentIdentifiers } from './government-identifiers'
import { complianceFor, fetchEmployeeCompliance } from './employee-compliance'
import { employeeSearchFilter } from './employee-search'

/**
 * Sanitize a user-supplied search term for interpolation into a PostgREST
 * `.or()` filter string. The filter grammar treats `,` as a clause separator,
 * `(` `)` as grouping, and `\` as an escape — a raw value containing any of
 * these could terminate or restructure the expression (filter injection).
 * They carry no meaning in a name/employee-no search, so they are stripped
 * rather than escaped. `%` and `_` remain as LIKE wildcards (documented
 * PostgREST behaviour).
 */
export function sanitizeOrFilterValue(value: string): string {
  return value.replace(/[,()\\]/g, '')
}

/** Most workers a compliance-filtered list will scan (same cap as the roster/analytics queries). */
const COMPLIANCE_FILTER_SCAN_LIMIT = 5000

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status })
}

export const FACTORY_DELETED_MESSAGE = 'This factory has been deleted. Choose another factory.'

/** TM003 is raised by the deployment trigger when the factory is deleted. */
const deploymentError = (error: { code?: string; message: string }) =>
  error.code === 'TM003' ? httpError(409, FACTORY_DELETED_MESSAGE) : new Error(error.message)

export class WorkerService {
  /**
   * Fetch complete dashboard data for a worker
   * All queries use RLS so worker only sees their own data
   */
  async getWorkerDashboard(userId: string, accessToken: string): Promise<WorkerDashboardData> {
    // Create a client with the user's access token for RLS enforcement
    const { createClient } = await import('@supabase/supabase-js')
    const supabaseUrl = process.env.SUPABASE_URL!
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY!
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })

    // 1-2. Fetch the profile (name and role; email is already available from the
    // session) and the employee record together: neither needs the other's result.
    const [profileResult, employeeResult] = await Promise.all([
      userClient
        .from('profiles')
        .select('id, first_name, middle_name, last_name, role_id, roles(name)')
        .eq('id', userId)
        .single(),
      userClient
        .from('employees')
        .select('*')
        .eq('profile_id', userId)
        .single(),
    ])

    const { data: profile, error: profileError } = profileResult
    if (profileError || !profile) {
      throw new Error('Profile not found')
    }

    const { data: employee, error: employeeError } = employeeResult
    if (employeeError && employeeError.code !== 'PGRST116') { // PGRST116 = no rows
      throw new Error(employeeError.message)
    }

    // If no employee record yet, return minimal data
    if (!employee) {
      return {
        profile: {
          id: profile.id,
          first_name: profile.first_name,
          middle_name: profile.middle_name,
          last_name: profile.last_name,
          email: null,
        },
        employee: null,
        personal_information: null,
        government_identifiers: null,
        educational_background: [],
        employment_history: [],
        deployment: null,
        requirements: [],
        notifications: [],
      }
    }

    const employeeId = employee.id

    // 3-8. Fetch all related data in parallel
    const [
      personalInfo,
      govIds,
      education,
      employment,
      deployment,
      requirements,
      notifications,
    ] = await Promise.all([
      // Personal information
      userClient
        .from('personal_information')
        .select('*')
        .eq('profile_id', userId)
        .single()
        .then(({ data, error }) => (error?.code === 'PGRST116' ? { data: null, error: null } : { data, error })),

      // Government identifiers (decrypted via get_government_identifiers)
      fetchGovernmentIdentifiers(userClient, employeeId),

      // Educational background
      userClient
        .from('educational_background')
        .select('*')
        .eq('employee_id', employeeId)
        .order('level', { ascending: true }),

      // Employment history
      userClient
        .from('employment_history')
        .select('*')
        .eq('employee_id', employeeId)
        .order('start_date', { ascending: false }),

      // Current deployment = newest row, the same rule HR uses for records,
      // extension, and archive (latestDeployment).
      userClient
        .from('deployment')
        .select('*, company:client_companies(company_name)')
        .eq('employee_id', employeeId)
        .order('created_at', { ascending: false })
        .limit(1),

      // Employee requirements with requirement details
      userClient
        .from('employee_requirements')
        .select('*, requirement:requirements(id, name, category:categories(type, name), validity_days)')
        .eq('employee_id', employeeId)
        .order('created_at', { ascending: false }),

      // Notifications (unread first)
      userClient
        .from('notifications')
        .select('*')
        .eq('receiver_id', userId)
        .order('is_read', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(50),
    ])

    // Handle errors
    for (const result of [personalInfo, govIds, education, employment, deployment, requirements, notifications]) {
      if (result.error) {
        console.error('[WorkerService] Query error:', result.error)
        throw new Error(result.error.message)
      }
    }

    // Workers cannot read client_companies under RLS (TMJ-121), so the embed is
    // null. The deployment row was read with the worker's own token, which
    // proves it is theirs; return only that company's name, via the service
    // role. Approved by Gar 2026-12-01 (option A, name only). Non-fatal.
    const currentDeployment = deployment.data && deployment.data.length > 0 ? (deployment.data[0] as any) : null
    if (currentDeployment) {
      let companyName: string | null = currentDeployment.company?.company_name ?? null
      if (!companyName && currentDeployment.company_id) {
        const { data: company } = await getSupabaseAdmin()
          .from('client_companies')
          .select('company_name')
          .eq('id', currentDeployment.company_id)
          .maybeSingle()
        companyName = company?.company_name ?? null
      }
      currentDeployment.company_name = companyName
    }

    return {
      profile: {
        id: profile.id,
        first_name: profile.first_name,
        middle_name: profile.middle_name,
        last_name: profile.last_name,
        email: null,
      },
      employee: employee as EmployeeRecord,
      personal_information: personalInfo.data as PersonalInformation | null,
      government_identifiers: govIds.data as GovernmentIdentifiers | null,
      educational_background: (education.data || []) as EducationalBackground[],
      employment_history: (employment.data || []) as EmploymentHistory[],
      deployment: currentDeployment as Deployment | null,
      // Flatten the embed to the EmployeeRequirement shape; the portal reads
      // requirement_name and category (the category type, e.g. 'Identity').
      requirements: (requirements.data || []).map((r: any) => ({
        ...r,
        requirement_name: r.requirement?.name || '',
        category: r.requirement?.category?.type || null,
      })) as EmployeeRequirement[],
      notifications: (notifications.data || []) as WorkerNotification[],
    }
  }

  /**
   * Mark notification as read
   */
  async markNotificationRead(userId: string, notificationId: string, accessToken: string): Promise<void> {
    const { createClient } = await import('@supabase/supabase-js')
    const supabaseUrl = process.env.SUPABASE_URL!
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY!
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })

    const { error } = await userClient
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('receiver_id', userId)

    if (error) {
      throw new Error(error.message)
    }
  }

  // ---------------------------------------------------------------------------
  // US-3.1: HR Staff Deployment Records CRUD (with audit trail)
  //
  // These methods run under the *caller's* access token so RLS policies
  // evaluate as the HR user (who holds the 'HR Staff' / 'HR Manager' / 'Owner'
  // role). Every mutating action writes to the `logs` table so the full
  // create/update/delete history is attributable to the acting HR user.
  // ---------------------------------------------------------------------------

  /** Build a Supabase client authenticated as the HR caller (RLS-safe). */
  private hrClient(accessToken: string) {
    const { createClient } = require('@supabase/supabase-js')
    const supabaseUrl = process.env.SUPABASE_URL!
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY!
    return createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })
  }

  /** List all deployment records with search + filter support.
   *
   * HR Staff / Manager / Owner can read all employees. Returns each record
   * joined with `profiles` (name), the active `deployment` row, and an
   * aggregated requirement summary so the UI can render the compliance
   * progress and contract dates in one request.
   */
  async listDeploymentRecords(params: {
    accessToken: string
    search?: string
    status?: string
    company_id?: string
    /** US-4.3: filter by the derived compliance badge. The badge comes from the
     *  `employee_compliance` view (TMJ-060), which this query cannot filter on, so
     *  when set every worker matching the other filters is scanned (capped at
     *  COMPLIANCE_FILTER_SCAN_LIMIT), filtered, and only then paginated here —
     *  `limit`/`offset` and `count` describe the FILTERED list. */
    compliance?: ComplianceBadge
    /** true: only archived workers; otherwise archived workers are excluded. */
    archived?: boolean
    limit?: number
    offset?: number
  }): Promise<{ data: HrDeploymentRecordWithRequirements[]; count: number | null }> {
    const client = this.hrClient(params.accessToken)

    const { search, status, company_id, compliance, archived = false, limit = 50, offset = 0 } = params

    // Build the base query with the employee + profile + deployment + company
    // joins that the management view needs. `deployment!left` so employees
    // without any deployment row still appear (master-list completeness —
    // US-3.9 wants the list of ALL employees); the latest deployment is
    // resolved in the mapping below.
    let query = client.from('employees').select(
      `id, profile_id, employee_no, employment_status, atm_account_no, hired_at, created_at, updated_at, position_id, applicant_id, archived_at, archive_reason,
       archiver:profiles!archived_by(first_name, last_name),
       profiles!profile_id!inner(first_name, middle_name, last_name, status),
       deployment!left(id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at)`,
      { count: 'exact' }
    )

    // Search: match name (profile), employee number, or department.
    if (search) {
      query = query.or(await employeeSearchFilter(client, sanitizeOrFilterValue(search)))
    }

    if (status) {
      query = query.eq('employment_status', status)
    }

    // TMJ-121 archive state lives on employees.archived_at.
    query = archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null)

    if (company_id) {
      query = query.eq('deployment.company_id', company_id)
    }

    query = query
      .order('created_at', { ascending: false })
      // Embed ordering: latest deployment first so `deployments[0]` is the
      // current assignment (verified against live PostgREST — dotted-path
      // order() fails with PGRST100, the foreignTable variant is required).
      .order('created_at', { foreignTable: 'deployment', ascending: false })
    // Without a compliance filter the database paginates. With one, the badge is not a column of this
    // query, so fetch the whole matching set (capped) and paginate after filtering.
    const scanAll = Boolean(compliance)
    query = scanAll
      ? query.range(0, COMPLIANCE_FILTER_SCAN_LIMIT - 1)
      : query.range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) {
      throw new Error(error.message)
    }
    // Never silently drop workers: if the scan was capped, say so instead of returning a partial filter.
    if (scanAll && count !== null && count > (data || []).length) {
      throw new Error(`Too many workers to filter by compliance (${count} > ${COMPLIANCE_FILTER_SCAN_LIMIT}). Narrow the search first.`)
    }

    // Requirement counts + badge from the database view (one copy of the rules, shared with analytics):
    // for exactly the fetched page, or for the whole roster when scanning for a compliance filter.
    const complianceByEmployee = scanAll
      ? await fetchEmployeeCompliance(client)
      : await fetchEmployeeCompliance(client, (data || []).map((row: any) => row.id))

    const formatted = (data || []).map((row: any) => {
      const profile = row.profiles
      // Latest deployment by created_at (ties fall back to the later contract
      // start) — the embed arrives pre-sorted by the query's order clause.
      const deployments: any[] = row.deployment || []
      const deployment = deployments[0]
      const { requirements, compliance: badge } = complianceFor(complianceByEmployee, row.id)
      return {
        id: row.id,
        employee_id: row.id,
        employee_no: row.employee_no,
        profile: profile
          ? {
              id: row.profile_id,
              first_name: profile.first_name,
              middle_name: profile.middle_name,
              last_name: profile.last_name,
              status: profile.status ?? null,
            }
          : null,
        company_id: deployment?.company_id ?? null,
        company_name: deployment?.company?.company_name || null,
        position: deployment?.position || null,
        department: deployment?.department || null,
        contract_start: deployment?.contract_start || null,
        contract_end: deployment?.contract_end || null,
        status: deployment?.status || 'Trainee',
        created_by: deployment?.created_by || null,
        created_at: deployment?.created_at || row.created_at,
        updated_at: deployment?.updated_at || row.updated_at,
        employment_status: row.employment_status,
        archived_at: row.archived_at ?? null,
        archive_reason: row.archive_reason ?? null,
        archived_by_name: row.archiver ? `${row.archiver.first_name} ${row.archiver.last_name}`.trim() : null,
        requirements,
        compliance: badge,
      } as HrDeploymentRecordWithRequirements
    })

    // US-4.3: filter by badge BEFORE paginating, so every page is full and `count` is the true size of the
    // filtered list. Without the filter, the PostgREST `count` (the true total for the SQL filters) is
    // kept so the UI's "X of Y" stays accurate.
    if (!compliance) return { data: formatted, count }
    const filtered = formatted.filter((r: HrDeploymentRecordWithRequirements) => r.compliance === compliance)
    return { data: filtered.slice(offset, offset + limit), count: filtered.length }
  }

  /**
   * US-4.2: enterprise-wide compliance overview for the HR dashboard.
   *
   * Reuses `listDeploymentRecords` (so the query shape, search/filter, and
   * the requirement summary stay in one place) and folds the per-worker
   * badges into an enterprise rollup: compliant / pending / at-risk / failed
   * counts, totals for every requirement bucket, and an urgent-alerts count
   * (documents already expired, plus those expiring within the 30-day lapse
   * window). The badge comes from the `employee_compliance` view.
   */
  async getComplianceOverview(params: {
    accessToken: string
    search?: string
    status?: string
    company_id?: string
    limit?: number
    offset?: number
  }): Promise<ComplianceOverview> {
    const { data, count } = await this.listDeploymentRecords(params)

    let compliant = 0
    let pending = 0
    let at_risk = 0
    let failed = 0
    let submitted_total = 0
    let missing_total = 0
    let expired_total = 0
    let expiring_soon_total = 0
    let urgent_alerts = 0

    for (const row of data) {
      const s = row.requirements
      submitted_total += s.submitted
      missing_total += s.missing
      expired_total += s.expired
      expiring_soon_total += s.expiring_soon
      switch (row.compliance) {
        case 'Compliant':
          compliant++
          break
        case 'Pending':
          pending++
          break
        case 'At Risk':
          at_risk++
          break
        case 'Failed':
          failed++
          break
      }
      // Urgent alerts = documents already expired, plus those expiring within
      // the 30-day window. A single expired document is itself urgent.
      if (s.expired > 0 || s.expiring_soon > 0) urgent_alerts++
    }

    return {
      total_workers: count ?? data.length,
      compliant,
      pending,
      at_risk,
      failed,
      submitted_total,
      missing_total,
      expired_total,
      expiring_soon_total,
      urgent_alerts,
      rows: data,
    }
  }

  /**
   * US-4.4: persistent compliance alerts for management.
   *
   * Detects documents that expire in the critical 14–30 day band (i.e. expiring
   * within 14–30 days from today). These are the "critical expiring" alerts that
   * survive page reloads and stay on the dashboard until the underlying
   * requirement is updated to a non-expiring state (Verified with a fresh
   * expiration, or otherwise resolved).
   *
   * The "escalation tracking" criterion is satisfied by re-surfacing any alert
   * that has persisted (i.e. the document is still flagged) across consecutive
   * overview fetches: the `escalated` flag on each alert marks a document that
   * was already expiring in the 14–30 day band on the *previous* fetch and
   * remains so — these get escalated to the top of the list until action is
   * taken. (There is no stored alert table per the governed-change rules — the
   * alert state is recomputed on every read from `employee_requirements`, so a
   * requirement-status change clears the alert and query invalidation refreshes
   * the UI.)
   *
   * Returns the alert list plus a count of unresolved (still-expiring) alerts
   * for the dashboard badge, and an `escalated_count` for the counter badge.
   */
  async getComplianceAlerts(params: {
    accessToken: string
    search?: string
    status?: string
    company_id?: string
    limit?: number
    offset?: number
  }): Promise<ComplianceAlertsResult> {
    const client = this.hrClient(params.accessToken)

    const { search, status, company_id, limit = 50, offset = 0 } = params
    const safeSearch = search ? sanitizeOrFilterValue(search) : undefined

    // US-4.4: re-scan the employee roster with the raw requirement rows
    // (requirement name via embed) so each critical-expiring document can be
    // itemized in the persistent alert list. Reuses the same query shape as
    // `listDeploymentRecords` (deployment!left, profiles!inner, etc.) — the
    // embed alias rules apply (alias must not appear in foreignTable paths).
    let query = client.from('employees').select(
      `id, profile_id, employee_no, employment_status, created_at, updated_at,
       profiles!profile_id!inner(first_name, middle_name, last_name, status),
       deployment!left(id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at),
       employee_requirements(id, requirement_id, status, issue_date, expiration_date, requirement:requirements!inner(name))`,
      { count: 'exact' }
    )

    if (safeSearch) {
      query = query.or(await employeeSearchFilter(client, safeSearch))
    }
    if (status) query = query.eq('employment_status', status)
    if (company_id) query = query.eq('deployment.company_id', company_id)

    query = query
      .order('created_at', { ascending: false })
      .order('created_at', { foreignTable: 'deployment', ascending: false })
      .range(offset, offset + limit - 1)

    const { data, error } = await query
    if (error) throw new Error(error.message)

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    // US-4.4 AC1: detect documents expiring within the 14–30 day band.
    const windowStart = new Date(today)
    windowStart.setDate(windowStart.getDate() + 14) // 14-day floor
    const windowEnd = new Date(today)
    windowEnd.setDate(windowEnd.getDate() + 30) // 30-day ceiling

    const alerts: ComplianceAlert[] = []
    let workersWithActiveAlert = 0

    for (const row of data || []) {
      const reqs = row.employee_requirements || []
      let hasActiveAlert = false

      for (const req of reqs) {
        const exp = req.expiration_date ? new Date(req.expiration_date) : null
        if (!exp || Number.isNaN(exp.getTime())) continue
        // Expired documents are lapsed (urgent), not "critical expiring".
        if (exp < today) continue
        // Critical expiring band: 14 days out, less than 30 days out.
        if (exp < windowStart || exp >= windowEnd) continue

        hasActiveAlert = true
        // Cap at 29: an expiration within 30 calendar days but a few hours
        // short of 30 ceil()s to 30, which would contradict the documented
        // "≥14, <30 days" band on the alert badge.
        const days = Math.min(29, Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)))
        alerts.push({
          employee_id: row.id,
          employee_no: row.employee_no,
          worker_name: row.profiles
            ? `${row.profiles.first_name} ${row.profiles.last_name}`.trim()
            : row.employee_no,
          company_name: row.deployment?.[0]?.company?.company_name || null,
          requirement_id: req.requirement_id,
          requirement_name: req.requirement?.name || req.requirement_id,
          expiration_date: req.expiration_date,
          days_remaining: days,
          // `escalated` is reconciled by the frontend on refetch (a document
          // that was already in the 14–30 band last time and still is gets the
          // escalated flag); the server only emits the raw signal here.
          escalated: false,
        })
      }

      if (hasActiveAlert) workersWithActiveAlert++
    }

    // Sort by soonest-to-expire so the most time-critical lapses surface first.
    alerts.sort((a, b) => a.days_remaining - b.days_remaining)

    return {
      alerts,
      unresolved_count: alerts.length,
      escalated_count: 0, // frontend-derived on persistence
      total_workers: data?.length ?? 0,
      workers_with_active_alerts: workersWithActiveAlert,
    }
  }

  /**
   * US-4.5: HR Manager / Admin analytics dashboard.
   *
   * Every metric is derived on read from `employees` / `deployment` /
   * `employee_requirements` / `logs` — no stored analytics column, no
   * trigger, no separate analytics table (`compliance_status` is computed
   * on read, decided 2026-12-04; this follows the same read-derived discipline
   * as US-4.2/US-4.4).
   *
   * Three parallel queries under the HR caller's token:
   *  1. The roster (employees + profiles + deployment + requirements) —
   *     headcount, factories, urgent alerts, drill-downs, churn trend.
   *  2. `logs` ordered by created_at desc — the recent-history audit feed.
   *  3. The same logs rows carry the actor's name via the profiles embed.
   */
  async getAnalyticsDashboard(accessToken: string, callerRole?: string): Promise<AnalyticsDashboard> {
    const client = this.hrClient(accessToken)
    // Owner cannot read `logs` under RLS (logs_select_operational_hr). They get
    // a server-shaped summary instead: when, what, who, and the record number,
    // never the changed values, IP, or profile id. Approved by Gar 2026-12-01.
    // callerRole comes from requirePermission's database lookup, not the client.
    const ownerSummary = callerRole === 'Owner'

    // ---- Query 1: the roster ----------------------------------------------
    // Same embed shape as `listDeploymentRecords` (deployment!left so
    // never-deployed workers still count toward the roster; requirement rows
    // for the urgent-alerts counter). Unpaged — the dashboard aggregates the
    // whole roster, and the aggregate must not silently miss rows past a page.
    const rosterQuery = client
      .from('employees')
      .select(
        `id, employee_no, created_at, archived_at,
         profiles!profile_id!inner(status, first_name, middle_name, last_name),
         deployment(id, department, company_id, company:client_companies(company_name), contract_end, status, created_at)`
      )
      .order('created_at', { ascending: false })
      .order('created_at', { foreignTable: 'deployment', ascending: false })
      .range(0, 4999)

    // ---- Query 2: the recent-history audit feed ----------------------------
    // AC6: the most recent CRUD actions by HR Staff. The audit_action enum is
    // ('Create','Update','Delete','Login','Generate'); the feed filters to the
    // three CRUD actions in PostgREST via in() so Login/Generate events don't
    // drown out record activity. RLS `logs_select_hr` already scopes reads to
    // HR roles; the actor's name comes from the profiles embed.
    const logsQuery = (ownerSummary ? getSupabaseAdmin() : client)
      .from('logs')
      .select(
        `id, profile_id, module, action, old_values, new_values, created_at,
         profile:profiles(first_name, middle_name, last_name)`
      )
      .in('action', ['Create', 'Update', 'Delete'])
      .order('created_at', { ascending: false })
      .range(0, 19)

    // The roster's embedded company relation can be absent under an Owner's
    // row-level read context even when the deployment carries a company ID.
    // Resolve those IDs through the existing authorized client-company read so
    // analytics presents the same meaningful client labels as other HR views.
    const companiesQuery = client
      .from('client_companies')
      .select('id, company_name')
      .range(0, 4999)

    // The four reads are independent, so they run together instead of paying the
    // database round trip four times in a row. Errors are checked in the original
    // order below, so the same failure is reported as before.
    const [rosterResult, logsResult, companiesResult, complianceResult] = await Promise.all([
      rosterQuery,
      logsQuery,
      companiesQuery,
      // Per-employee compliance for the whole roster, from the same database view
      // the worker list uses, so the urgent-alerts tile and the compliance
      // overview tile cannot disagree.
      fetchEmployeeCompliance(client).then(
        (value) => ({ value, error: null as unknown }),
        (error: unknown) => ({ value: null, error }),
      ),
    ])

    const { data: roster, error: rosterError } = rosterResult
    if (rosterError) throw new Error(rosterError.message)

    const { data: logsRows, error: logsError } = logsResult
    if (logsError) {
      // Same discipline as getDeploymentRecord: a failing audit feed must not
      // read as "no history".
      throw new Error(`Failed to load recent history: ${logsError.message}`)
    }

    const { data: companyRows, error: companiesError } = companiesResult
    if (companiesError) throw new Error(`Failed to load client companies: ${companiesError.message}`)

    if (complianceResult.error) throw complianceResult.error
    const complianceByEmployee = complianceResult.value!

    const companyNames = new Map<string, string>((companyRows || []).map((company: any): [string, string] => [
      String(company.id),
      typeof company.company_name === 'string' && company.company_name.trim() ? company.company_name : 'Client unavailable',
    ]))

    const employeeNo = (log: any) => log.new_values?.employee_no ?? log.old_values?.employee_no
    const recent_history: AnalyticsAuditEntry[] = (logsRows || []).map((log: any) => ({
      id: log.id,
      profile_id: ownerSummary ? null : log.profile_id,
      module: log.module,
      action: log.action,
      // RA 10173: the feed shows a record number only. Changed values and IP addresses never leave the server here.
      old_values: null,
      new_values: typeof employeeNo(log) === 'string' ? { employee_no: employeeNo(log) } : null,
      ip_address: null,
      created_at: log.created_at,
      actor: log.profile
        ? {
            id: ownerSummary ? '' : log.profile_id ?? '',
            first_name: log.profile.first_name,
            middle_name: log.profile.middle_name,
            last_name: log.profile.last_name,
          }
        : null,
    }))

    // ---- Roster aggregation (all derived in JS — PostgREST has no embed
    //      aggregates on this api version, same as the US-3.9 rollups) -------
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    let total_workers = 0
    let active_workers = 0
    let urgent_alerts = 0
    const activeCompanyIds = new Set<string>()
    const departmentCounts = new Map<string, number>()
    const companyCounts = new Map<string, number>()

    // Churn trend window: the last 3 calendar months ending at the current
    // month (US-4.5 AC5). contracts_ended = deployments whose contract ended
    // in that month; active_workers = the roster's deployed headcount
    // at the end of each month (workers on file by month end who are deployed
    // today — per-worker archive dates aren't tracked, so the current
    // roster is the authoritative snapshot).
    const trendMonths: AnalyticsMonthlyTrend[] = []
    const monthStarts: Date[] = []
    const monthEnds: number[] = []
    for (let i = 2; i >= 0; i--) {
      const anchor = new Date(today.getFullYear(), today.getMonth() - i, 1)
      trendMonths.push({
        month: `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, '0')}`,
        contracts_ended: 0,
        active_workers: 0,
      })
      monthStarts.push(new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0))
      // Last instant of that month: first instant of the next month minus 1ms.
      monthEnds.push(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1, 0, 0, 0, 0).getTime() - 1)
    }
    // The trend counts month buckets against the OLDEST-known activity time
    // per worker (first created_at among deployments), so a worker who
    // arrived mid-window doesn't inflate earlier months.
    const earliestWorkerActivity = new Map<string, number>()
    // Active worker = Active account, not archived, and at least one
    // non-Ended deployment. An account with no current assignment (e.g. a
    // restored worker) is on file but not deployed.
    const deployedWorkerIds = new Set<string>()

    for (const row of roster || []) {
      total_workers++
      const profile = row.profiles as any
      const deployments: any[] = row.deployment || []
      const isActive = profile?.status === 'Active' && !row.archived_at && deployments.some((d: any) => d.status !== 'Ended')
      if (isActive) {
        active_workers++
        deployedWorkerIds.add(row.id)
      }

      // Urgent alerts (worker-level, consistent with US-4.2's overview:
      // `expired > 0 || expiring_soon > 0`). Reading the same view keeps this
      // counter and the compliance-overview counter from drifting apart — they
      // must agree or the two dashboard tiles contradict each other.
      const { requirements } = complianceFor(complianceByEmployee, row.id)
      if (requirements.expired > 0 || requirements.expiring_soon > 0) urgent_alerts++

      const firstActivity = deployments.length
        ? Math.min(...deployments.map((d: any) => new Date(d.created_at).getTime()))
        : new Date(row.created_at).getTime()
      earliestWorkerActivity.set(row.id, firstActivity)

      // Distinct companies with at least one non-Ended deployment = active
      // factories (the client-factory rollup mirrors listClientMaster's
      // `status !== 'Ended'` definition).
      const companies = new Set<string>()
      const departments = new Set<string>()
      for (const d of deployments) {
        if (d.status !== 'Ended' && d.company_id) {
          companies.add(d.company_id)
          departments.add(d.department || 'Unassigned')
        }
      }
      for (const c of companies) activeCompanyIds.add(c)
      for (const dept of departments) {
        departmentCounts.set(dept, (departmentCounts.get(dept) ?? 0) + 1)
      }
      // Client drill-down counts distinct workers per company (a worker with
      // two assignments is counted once per company they serve).
      for (const c of companies) {
        companyCounts.set(c, (companyCounts.get(c) ?? 0) + 1)
      }

      // Churn: contracts that ended within the trend window (the explicit
      // windowStart bound keeps old Ended contracts from landing in the
      // oldest bucket).
      for (const d of deployments) {
        if (d.status === 'Ended' && d.contract_end) {
          const end = new Date(d.contract_end)
          const endTime = end.getTime()
          if (!Number.isNaN(endTime) && endTime >= monthStarts[0].getTime()) {
            const bucket = monthEnds.findIndex((me) => endTime <= me)
            if (bucket >= 0) trendMonths[bucket].contracts_ended++
          }
        }
      }
    }

    // Active headcount at the end of each trend month = workers already on
    // file by then who are deployed now (archive dates aren't tracked
    // per-worker; the current roster is the authoritative snapshot).
    for (let i = 0; i < trendMonths.length; i++) {
      const end = monthEnds[i]
      let count = 0
      for (const row of roster || []) {
        if (deployedWorkerIds.has(row.id) && (earliestWorkerActivity.get(row.id) ?? Infinity) <= end) count++
      }
      trendMonths[i].active_workers = count
    }

    const department_drilldown: AnalyticsDrilldownBucket[] = [...departmentCounts.entries()]
      .map(([name, worker_count]) => ({ name, worker_count }))
      .sort((a, b) => b.worker_count - a.worker_count || a.name.localeCompare(b.name))
      .slice(0, 8)

    const client_drilldown: AnalyticsDrilldownBucket[] = [...companyCounts.entries()]
      .map(([company_id, worker_count]) => ({ name: companyNames.get(company_id) || 'Client unavailable', worker_count }))
      .sort((a, b) => b.worker_count - a.worker_count || a.name.localeCompare(b.name))
      .slice(0, 8)

    // ---- Upcoming renewals: contracts ending in the 30–60 day window ------
    const renewalStart = new Date(today)
    renewalStart.setDate(renewalStart.getDate() + 30)
    const renewalEnd = new Date(today)
    renewalEnd.setDate(renewalEnd.getDate() + 60)

    const upcoming_renewals: AnalyticsUpcomingRenewal[] = []
    for (const row of roster || []) {
      const deployments: any[] = row.deployment || []
      const latest = deployments[0]
      if (!latest || latest.status === 'Ended' || !latest.contract_end) continue
      // contract_end is a DATE column and arrives as 'YYYY-MM-DD'; appending
      // T00:00:00 makes JS parse it as LOCAL midnight rather than UTC, so the
      // window bounds compare like-for-like. Parsing bare date strings (UTC)
      // against a local-midnight boundary shifts the effective window by the
      // UTC offset — a contract ending exactly on day+30/60 would fall just
      // outside in UTC+8 (the same ceil-breach class of bug the US-4.4
      // review caught on days_remaining).
      const end = new Date(`${latest.contract_end}T00:00:00`)
      if (Number.isNaN(end.getTime())) continue
      if (end < renewalStart || end > renewalEnd) continue
      const profile = row.profiles as any
      upcoming_renewals.push({
        employee_id: row.id,
        employee_no: row.employee_no,
        worker_name: profile
          ? `${profile.first_name} ${profile.last_name}`.trim()
          : row.employee_no,
        company_name: latest.company?.company_name || null,
        contract_end: latest.contract_end,
        // Cap at 60: a stray time component in contract_end could ceil past
        // the documented 30–60 band otherwise (same discipline as the US-4.4
        // days_remaining cap).
        days_remaining: Math.min(60, Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))),
      })
    }
    upcoming_renewals.sort((a, b) => a.days_remaining - b.days_remaining)

    return {
      total_workers,
      active_workers,
      total_active_factories: activeCompanyIds.size,
      urgent_alerts,
      department_drilldown,
      client_drilldown,
      churn_retention: trendMonths,
      upcoming_renewals,
      recent_history,
    }
  }

  /** Get a single employee's full deployment record with requirement checklist
   *  and audit-trail entries. */
  async getDeploymentRecord(employeeId: string, accessToken: string): Promise<HrDeploymentDetail | null> {
    const client = this.hrClient(accessToken)

    const { data, error } = await client
      .from('employees')
      .select(
        `id, profile_id, employee_no, employment_status, atm_account_no, vaccine, hired_at, created_at, updated_at, position_id, applicant_id,
         profiles!profile_id!inner(first_name, middle_name, last_name,
           personal_information(birth_date, birth_place, gender, civil_status, citizenship, religion, address, contact_number, father_name, mother_name, emergency_contact, emergency_contact_number)),
         deployment(id, company_id, company:client_companies(company_name, address, manager_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at),
         employee_requirements(id, requirement_id, status, issue_date, expiration_date, remarks, verified_at, requirement:requirements!inner(name, validity_days, category:categories(type, name)))`
      )
      .eq('id', employeeId)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null
      throw new Error(error.message)
    }

    const row = data as any
    const profile = row.profiles
    const deployment = (row.deployment || [])[0]
    const govIdsResult = await fetchGovernmentIdentifiers(client, employeeId)
    if (govIdsResult.error) throw new Error(govIdsResult.error.message)
    const govIds = govIdsResult.data
    // personal_information hangs off the profile (profile_id), not the employee; PostgREST returns one row as an
    // object for a unique foreign key and a list otherwise.
    const embeddedInfo = row.profiles?.personal_information
    const personalInfo = (Array.isArray(embeddedInfo) ? embeddedInfo[0] : embeddedInfo) ?? null
    const requirements = (row.employee_requirements || []).map((r: any) => ({
      id: r.id,
      requirement_id: r.requirement_id,
      requirement_name: r.requirement?.name || '',
      category: r.requirement?.category?.name || null,
      category_type: r.requirement?.category?.type || null,
      validity_days: r.requirement?.validity_days || null,
      status: r.status,
      issue_date: r.issue_date,
      expiration_date: r.expiration_date,
      remarks: r.remarks,
      verified_at: r.verified_at,
    }))

    // Audit trail: profile history + logs for this employee's records.
    const audit: AuditLogRow[] = []

    // Logs are inserted directly into the logs table; fetch them by filtering
    // new_values/old_values referencing this employee. Because RLS on logs
    // only permits HR roles, this is safe under the HR token.
    //
    // Filter grammar (live-verified US-3.11): the PostgREST or() filter
    // parses `new_values->>employee_id.eq.<uuid>` — the nested
    // and(new_values->'employee_id',eq.…) form used previously failed
    // PGRST100, which silently emptied the Audit Log panel (the error was
    // swallowed below). `->>` (text extraction) also keeps the comparison a
    // plain string equality, matching how the UUIDs are stored in the JSONB.
    const { data: logsData, error: logsError } = await client
      .from('logs')
      .select(
        `id, profile_id, module, action, old_values, new_values, ip_address, created_at,
         profile:profiles(first_name, middle_name, last_name)`
      )
      .or(`new_values->>employee_id.eq.${employeeId},old_values->>employee_id.eq.${employeeId}`)
      .order('created_at', { ascending: false })
      .limit(50)

    if (logsError) {
      // US-3.11 AC3: the audit history is read-only but it must be visible —
      // a failing history query must not read as "no history".
      throw new Error(`Failed to load audit trail: ${logsError.message}`)
    }

    ;(logsData || []).forEach((log: any) => {
      audit.push({
        id: log.id,
        profile_id: log.profile_id,
        module: log.module,
        action: log.action,
        old_values: log.old_values,
        new_values: log.new_values,
        ip_address: log.ip_address,
        created_at: log.created_at,
        actor: log.profile
          ? {
              id: log.profile_id ?? '',
              first_name: log.profile.first_name,
              middle_name: log.profile.middle_name,
              last_name: log.profile.last_name,
            }
          : null,
      })
    })

    return {
      id: row.id,
      employee_id: row.id,
      employee_no: row.employee_no,
      profile: profile
        ? {
            id: row.profile_id,
            first_name: profile.first_name,
            middle_name: profile.middle_name,
            last_name: profile.last_name,
          }
        : null,
      company_id: deployment?.company_id || null,
      company_name: deployment?.company?.company_name || null,
      company_address: deployment?.company?.address || null,
      company_manager: deployment?.company?.manager_name || null,
      position: deployment?.position || null,
      department: deployment?.department || null,
      contract_start: deployment?.contract_start || null,
      contract_end: deployment?.contract_end || null,
      status: deployment?.status || 'Trainee',
      created_by: deployment?.created_by || null,
      created_at: deployment?.created_at || row.created_at,
      updated_at: deployment?.updated_at || row.updated_at,
      employment_status: row.employment_status,
      government_identifiers: govIds
        ? {
            id: govIds.id || '',
            employee_id: govIds.employee_id || employeeId,
            sss_number: govIds.sss_number,
            philhealth_number: govIds.philhealth_number,
            pagibig_number: govIds.pagibig_number,
            tin_number: govIds.tin_number,
          }
        : null,
      personal_information: personalInfo || null,
      requirements,
      audit,
    }
  }

  /** US-3.7: fields for the legal-size Dispatch Form. Education and employment
   *  history were captured on the Online Application and stay on the applicant
   *  rows, so they are read through `employees.applicant_id`. */
  async getDispatchForm(employeeId: string, accessToken: string, editing = false): Promise<DispatchFormData | null> {
    const client = this.hrClient(accessToken)
    const { data, error } = await client
      .from('employees')
      .select(
        `employee_no, applicant_id, employment_status, hired_at, archived_at,
         profiles!profile_id!inner(first_name, middle_name, last_name,
           personal_information(birth_date, birth_place, gender, civil_status, citizenship, religion, height, weight,
             address, contact_number, father_name, father_occupation, mother_name, mother_occupation, spouse_name,
             spouse_birthdate, spouse_birthplace, spouse_occupation, number_of_children, language, emergency_contact,
             emergency_contact_address, emergency_contact_number, emergency_contact_relationship))`
      )
      .eq('id', employeeId)
      .single()
    if (error) {
      if (error.code === 'PGRST116') return null
      throw new Error(error.message)
    }

    const row = data as any
    const none = { data: [], error: null }
    if (editing && row.archived_at) return null
    const [ids, education, employment, deployment] = await Promise.all([
      fetchGovernmentIdentifiers(client, employeeId),
      row.applicant_id
        ? client.from('applicant_educational_background').select(editing ? 'id, level, school, course, from_year, to_year, graduated' : 'level, school, course, from_year, to_year, graduated')
            .eq('applicant_id', row.applicant_id).order('from_year', { ascending: true })
        : none,
      row.applicant_id
        ? client.from('applicant_employment_history').select(editing ? 'id, company_name, start_date, end_date, reason_for_leaving' : 'company_name, start_date, end_date, reason_for_leaving')
            .eq('applicant_id', row.applicant_id).order('start_date', { ascending: false })
        : none,
      editing
        ? client.from('deployment').select('id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status')
            .eq('employee_id', employeeId).order('created_at', { ascending: false })
            .order('contract_start', { ascending: false, nullsFirst: false }).order('id', { ascending: false }).limit(1)
        : none,
    ])
    for (const result of [ids, education, employment, deployment]) if (result.error) throw new Error(result.error.message)

    const profile = row.profiles
    const info = Array.isArray(profile.personal_information) ? profile.personal_information[0] : profile.personal_information
    const gov = ids.data
    return {
      ...(editing && {
        profile: { first_name: profile.first_name, middle_name: profile.middle_name, last_name: profile.last_name },
        deployment: deployment.data?.[0]
          ? { ...deployment.data[0], employment_status: row.employment_status, hired_at: row.hired_at }
          : null,
      }),
      employee_no: row.employee_no,
      full_name: [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean).join(' '),
      personal_information: info ?? null,
      government_identifiers: gov
        ? { sss_number: gov.sss_number, philhealth_number: gov.philhealth_number, pagibig_number: gov.pagibig_number, tin_number: gov.tin_number }
        : null,
      educational_background: education.data || [],
      employment_history: employment.data || [],
    }
  }

  /** Reference data for the create/edit form: companies, positions, requirements. */
  async getDeploymentReference(accessToken: string): Promise<{
    companies: ClientCompany[]
    positions: Position[]
    requirements: ReferenceRequirement[]
  }> {
    const client = this.hrClient(accessToken)

    const [companiesRes, positionsRes, requirementsRes] = await Promise.all([
      client.from('client_companies').select('id, company_name').is('archived_at', null).order('company_name'),
      client.from('positions').select('id, name').order('name'),
      client
        .from('requirements')
        .select('id, name, validity_days, category:categories(type, name)')
        .eq('active', true)
        .order('name'),
    ])

    return {
      companies: companiesRes.data?.map((r: any) => ({ id: r.id, company_name: r.company_name })) || [],
      positions: positionsRes.data?.map((r: any) => ({ id: r.id, name: r.name })) || [],
      requirements:
        requirementsRes.data?.map((r: any) => ({
          id: r.id,
          name: r.name,
          validity_days: r.validity_days,
          category: r.category?.name || null,
          category_type: r.category?.type || null,
        })) || [],
    }
  }

  /** Refuse a deleted factory before any other row is written; the trigger still covers the race. */
  private async assertFactoryNotDeleted(client: any, companyId: string) {
    const { data, error } = await client.from('client_companies').select('archived_at').eq('id', companyId).maybeSingle()
    if (error) throw new Error(error.message)
    if (data?.archived_at) throw httpError(409, FACTORY_DELETED_MESSAGE)
  }

  /** Create a new deployment record for an employee. */
  async createDeploymentRecord(params: {
    accessToken: string
    profileId: string
    employeeNo: string
    employmentStatus: 'Trainee' | 'Regular'
    companyId: string
    position: string
    department: string
    contractStart: string | null
    contractEnd: string | null
  }): Promise<string> {
    const { accessToken, profileId, employeeNo, employmentStatus, companyId, position, department, contractStart, contractEnd } = params
    const client = this.hrClient(accessToken)

    await this.assertFactoryNotDeleted(client, companyId)

    // 1. Create the employee row.
    const { data: employeeData, error: empError } = await client
      .from('employees')
      .insert({
        profile_id: profileId,
        employee_no: employeeNo,
        employment_status: employmentStatus,
        hired_at: employmentStatus === 'Regular' ? (contractStart || new Date().toISOString().split('T')[0]) : null,
      })
      .select('id')
      .single()

    if (empError) throw new Error(empError.message)
    const employeeId = employeeData.id

    // 2. Create the deployment record.
    const { data: deploymentData, error: depError } = await client
      .from('deployment')
      .insert({
        employee_id: employeeId,
        company_id: companyId,
        position,
        department,
        contract_start: contractStart,
        contract_end: contractEnd,
        status: employmentStatus,
        created_by: profileId,
      })
      .select('id')
      .single()

    if (depError) {
      // Rollback WITHOUT a hard delete (US-3.11 AC1: never destroy historical
      // worker records). The employee row is marked Inactive so a failed
      // creation attempt leaves a traceable, read-only audit record instead
      // of silently disappearing; the audit trail keeps the full picture.
      await client.from('profiles').update({ status: 'Inactive' }).eq('id', profileId)
      throw deploymentError(depError)
    }

    // 3. Initialize employee_requirements for each active requirement.
    const { data: allRequirements, error: reqError } = await client
      .from('requirements')
      .select('id')
      .eq('active', true)

    if (!reqError && allRequirements) {
      const reqInserts = allRequirements.map((req: any) => ({
        employee_id: employeeId,
        requirement_id: req.id,
      }))
      await client.from('employee_requirements').insert(reqInserts)
    }

    return employeeId
  }

  /** Update an employee's deployment record (company, position, contract dates, status). */
  async updateDeploymentRecord(params: {
    accessToken: string
    employeeId: string
    companyId?: string
    position?: string
    department?: string
    contractStart?: string | null
    contractEnd?: string | null
    status?: 'Trainee' | 'Regular' | 'Ended'
    employmentStatus?: 'Trainee' | 'Regular'
    hiredAt?: string | null
    oldValues?: Record<string, unknown>
  }): Promise<void> {
    const { accessToken, employeeId, companyId, position, department, contractStart, contractEnd, status, employmentStatus, hiredAt, oldValues } = params
    const client = this.hrClient(accessToken)

    // Capture old employee values for the audit log.
    const { data: oldEmployee } = await client.from('employees').select('*, profiles!profile_id(first_name, middle_name, last_name)').eq('id', employeeId).single()
    const { data: oldDeployment } = await client.from('deployment').select('*').eq('employee_id', employeeId).order('created_at', { ascending: false }).limit(1).single()

    // Same rule as the database trigger: moving to a factory or reopening an ended
    // deployment needs a live one; other edits to its history are allowed.
    const targetCompany = companyId ?? oldDeployment?.company_id
    const reopened = oldDeployment?.status === 'Ended' && status !== undefined && status !== 'Ended'
    if (targetCompany && (targetCompany !== oldDeployment?.company_id || reopened)) {
      await this.assertFactoryNotDeleted(client, targetCompany)
    }

    // Update employee row if employment status changed.
    const employeeUpdates: Record<string, unknown> = {}
    if (employmentStatus !== undefined) employeeUpdates.employment_status = employmentStatus
    if (hiredAt !== undefined) employeeUpdates.hired_at = hiredAt
    if (Object.keys(employeeUpdates).length > 0) {
      const { error: empError } = await client.from('employees').update(employeeUpdates).eq('id', employeeId)
      if (empError) throw new Error(empError.message)
    }

    // Update deployment row(s).
    const deploymentUpdates: Record<string, unknown> = {}
    if (companyId !== undefined) deploymentUpdates.company_id = companyId
    if (position !== undefined) deploymentUpdates.position = position
    if (department !== undefined) deploymentUpdates.department = department
    if (contractStart !== undefined) deploymentUpdates.contract_start = contractStart
    if (contractEnd !== undefined) deploymentUpdates.contract_end = contractEnd
    if (status !== undefined) deploymentUpdates.status = status

    if (Object.keys(deploymentUpdates).length > 0) {
      // US-3.11 AC2 (soft-updates with audit versioning): scope the update to
      // the LATEST deployment row only. `.eq('employee_id', ...)` would
      // rewrite every historical assignment, destroying the before/after
      // trail the audit log records. Ended contracts are history, not state.
      const { data: latest, error: latestError } = await client
        .from('deployment')
        .select('id')
        .eq('employee_id', employeeId)
        .order('created_at', { ascending: false })
        .limit(1)

      if (latestError) throw new Error(latestError.message)

      const { error: depError } = await client
        .from('deployment')
        .update(deploymentUpdates)
        .eq('id', latest?.[0]?.id ?? '')
      if (depError) throw deploymentError(depError)
    }
  }

  /** Archive a worker (US-3.11: soft, history-preserving).
   *
   * TMJ-121 stores archive state on employees.archived_at/archived_by/
   * archive_reason. Only the CURRENT deployment row is ended; earlier rows
   * are history and stay untouched. Profile status (the login account) is
   * account management and is not changed here.
   */
  async archiveDeploymentRecord(params: {
    accessToken: string
    employeeId: string
    actingProfileId: string
    reason: string
    ipAddress?: string
  }): Promise<{ archived_at: string }> {
    const { accessToken, employeeId, actingProfileId, reason, ipAddress } = params
    const client = this.hrClient(accessToken)

    const { data: employee, error } = await client
      .from('employees')
      .select('id, employee_no, archived_at')
      .eq('id', employeeId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!employee) throw httpError(404, 'Worker record not found.')
    if (employee.archived_at) throw httpError(409, 'This worker is already archived.')

    const latest = await this.latestDeployment(client, employeeId)
    const archivedAt = new Date().toISOString()
    const { data: updated, error: archiveError } = await client
      .from('employees')
      .update({ archived_at: archivedAt, archived_by: actingProfileId, archive_reason: reason })
      .eq('id', employeeId)
      .is('archived_at', null)
      .select('id')
    if (archiveError) throw new Error(archiveError.message)
    if (!updated?.length) throw httpError(409, 'This worker was archived by someone else. Reload and try again.')

    if (latest && latest.status !== 'Ended') {
      const { error: endError } = await client.from('deployment').update({ status: 'Ended' }).eq('id', latest.id)
      if (endError) {
        // Compensate so the worker is not left half-archived.
        await client.from('employees').update({ archived_at: null, archived_by: null, archive_reason: null }).eq('id', employeeId)
        throw new Error(endError.message)
      }
    }

    await writeAuditLog({
      profileId: actingProfileId,
      module: 'deployment_records',
      action: 'Update',
      oldValues: { employee_id: employeeId, employee_no: employee.employee_no, archived_at: null, deployment_status: latest?.status ?? null },
      newValues: { employee_id: employeeId, employee_no: employee.employee_no, archived_at: archivedAt, archive_reason: reason, deployment_status: latest ? 'Ended' : null },
      ipAddress,
      accessToken,
    })
    return { archived_at: archivedAt }
  }

  /** Restore an archived worker. The ended deployment stays Ended (history);
   *  HR reassigns the worker by editing the record. */
  async restoreDeploymentRecord(params: {
    accessToken: string
    employeeId: string
    actingProfileId: string
    ipAddress?: string
  }): Promise<void> {
    const { accessToken, employeeId, actingProfileId, ipAddress } = params
    const client = this.hrClient(accessToken)

    const { data: employee, error } = await client
      .from('employees')
      .select('id, employee_no, archived_at, archive_reason')
      .eq('id', employeeId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!employee) throw httpError(404, 'Worker record not found.')
    if (!employee.archived_at) throw httpError(409, 'This worker is not archived.')

    const { data: updated, error: restoreError } = await client
      .from('employees')
      .update({ archived_at: null, archived_by: null, archive_reason: null })
      .eq('id', employeeId)
      .eq('archived_at', employee.archived_at)
      .select('id')
    if (restoreError) throw new Error(restoreError.message)
    if (!updated?.length) throw httpError(409, 'This worker was changed by someone else. Reload and try again.')

    await writeAuditLog({
      profileId: actingProfileId,
      module: 'deployment_records',
      action: 'Update',
      oldValues: { employee_id: employeeId, employee_no: employee.employee_no, archived_at: employee.archived_at, archive_reason: employee.archive_reason },
      newValues: { employee_id: employeeId, employee_no: employee.employee_no, archived_at: null, restored: true },
      ipAddress,
      accessToken,
    })
  }

  /** Extend the current contract and record it in deployment_contract_extensions.
   *
   * ponytail: two writes compensated in code, not one DB transaction; a crash
   * between them can leave the new end date without its history row.
   * Upgrade path: an RPC wrapping both writes (needs a governed migration).
   */
  async extendContract(params: {
    accessToken: string
    employeeId: string
    actingProfileId: string
    newContractEnd: string
    reason: string
    ipAddress?: string
  }): Promise<{ deployment_id: string; previous_contract_end: string; new_contract_end: string }> {
    const { accessToken, employeeId, actingProfileId, newContractEnd, reason, ipAddress } = params
    const client = this.hrClient(accessToken)

    const { data: employee, error } = await client
      .from('employees')
      .select('id, employee_no, archived_at')
      .eq('id', employeeId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!employee) throw httpError(404, 'Worker record not found.')
    if (employee.archived_at) throw httpError(409, 'Archived workers cannot have their contract extended.')

    const latest = await this.latestDeployment(client, employeeId)
    if (!latest || latest.status === 'Ended') throw httpError(409, 'This worker has no active deployment to extend.')
    if (!latest.contract_end) throw httpError(409, 'The current deployment has no contract end date to extend.')
    if (newContractEnd <= latest.contract_end) {
      throw httpError(400, `The new end date must be after the current end date (${latest.contract_end}).`)
    }

    const { data: updated, error: updateError } = await client
      .from('deployment')
      .update({ contract_end: newContractEnd })
      .eq('id', latest.id)
      .eq('contract_end', latest.contract_end) // no lost update
      .select('id')
    if (updateError) throw new Error(updateError.message)
    if (!updated?.length) throw httpError(409, 'The contract was changed by someone else. Reload and try again.')

    const { error: historyError } = await client.from('deployment_contract_extensions').insert({
      deployment_id: latest.id,
      previous_contract_end: latest.contract_end,
      new_contract_end: newContractEnd,
      reason,
      extended_by: actingProfileId,
    })
    if (historyError) {
      await client.from('deployment').update({ contract_end: latest.contract_end }).eq('id', latest.id).eq('contract_end', newContractEnd)
      throw new Error(historyError.message)
    }

    await writeAuditLog({
      profileId: actingProfileId,
      module: 'deployment_records',
      action: 'Update',
      oldValues: { employee_id: employeeId, employee_no: employee.employee_no, deployment_id: latest.id, contract_end: latest.contract_end },
      newValues: { employee_id: employeeId, employee_no: employee.employee_no, deployment_id: latest.id, contract_end: newContractEnd, extension_reason: reason },
      ipAddress,
      accessToken,
    })
    return { deployment_id: latest.id, previous_contract_end: latest.contract_end, new_contract_end: newContractEnd }
  }

  /** Contract extension history across all of a worker's deployments, newest first. */
  async listContractExtensions(employeeId: string, accessToken: string) {
    const client = this.hrClient(accessToken)
    const { data: deployments, error } = await client.from('deployment').select('id').eq('employee_id', employeeId)
    if (error) throw new Error(error.message)
    const ids = (deployments ?? []).map((d: { id: string }) => d.id)
    if (ids.length === 0) return []
    const { data, error: historyError } = await client
      .from('deployment_contract_extensions')
      .select('id, deployment_id, previous_contract_end, new_contract_end, reason, extended_at, extender:profiles!extended_by(first_name, last_name)')
      .in('deployment_id', ids)
      .order('extended_at', { ascending: false })
    if (historyError) throw new Error(historyError.message)
    return data ?? []
  }

  /** The worker's current (latest-created) deployment row, if any. */
  private async latestDeployment(client: any, employeeId: string): Promise<{ id: string; status: string; contract_end: string | null } | null> {
    const { data, error } = await client
      .from('deployment')
      .select('id, status, contract_end')
      .eq('employee_id', employeeId)
      .order('created_at', { ascending: false })
      .limit(1)
    if (error) throw new Error(error.message)
    return data?.[0] ?? null
  }

  /** Update the compliance status of a single requirement for an employee. */
  async updateRequirementStatus(params: {
    accessToken: string
    employeeId: string
    requirementId: string
    status: 'Pending' | 'Submitted' | 'Verified' | 'Rejected' | 'Expired'
    issueDate?: string | null
    expirationDate?: string | null
    remarks?: string | null
    verifiedBy?: string | null
    oldValues?: Record<string, unknown>
  }): Promise<void> {
    const { accessToken, employeeId, requirementId, status, issueDate, expirationDate, remarks, verifiedBy } = params
    const client = this.hrClient(accessToken)

    const updates: Record<string, unknown> = { status }
    if (issueDate !== undefined) updates.issue_date = issueDate
    if (expirationDate !== undefined) updates.expiration_date = expirationDate
    if (remarks !== undefined) updates.remarks = remarks
    if (verifiedBy !== undefined) {
      updates.verified_by = verifiedBy
      updates.verified_at = status === 'Verified' ? new Date().toISOString() : null
    }

    const { error } = await client
      .from('employee_requirements')
      .update(updates)
      .eq('employee_id', employeeId)
      .eq('requirement_id', requirementId)

    if (error) throw new Error(error.message)
  }

  // ---------------------------------------------------------------------------
  // US-3.9: Master List Management
  // ---------------------------------------------------------------------------

  /** Allowed Employee Master List sort columns mapped to PostgREST targets.
   *  An allow-list (not raw string interpolation) keeps the `order()` target
   *  injection-safe. Nulls sort last regardless of direction (nullsFirst:
   *  false) so workers without a deployment don't lead the list. */
  private static readonly EMPLOYEE_SORT_MAP: Record<HrEmployeeSortColumn, { column: string; foreignTable?: string }> = {
    employee_no: { column: 'employee_no' },
    full_name: { column: 'last_name', foreignTable: 'profiles' },
    company_name: { column: 'company_name', foreignTable: 'deployment.client_companies' },
    employment_status: { column: 'employment_status' },
    contract_end: { column: 'contract_end', foreignTable: 'deployment' },
    created_at: { column: 'created_at' },
  }

  /** Employee Master List (US-3.9): every employee with their most recent
   *  deployment assignment.
   *
   *  Distinct from `listDeploymentRecords` (US-3.1): that view is the
   *  operations workflow (compliance progress, filters, CRUD); this is the
   *  authoritative roster — includes never-deployed employees, supports
   *  server-side sorting, and reports the archived (Inactive-profile) count
   *  separately so the archived segment stays visible without mixing into the
   *  active list.
   */
  async listEmployeeMaster(params: {
    accessToken: string
    search?: string
    status?: string
    company_id?: string
    sort?: HrEmployeeSortColumn
    direction?: HrSortDirection
    limit?: number
    offset?: number
  }): Promise<HrMasterListResult<HrEmployeeMasterRow>> {
    const client = this.hrClient(params.accessToken)

    const {
      search,
      status,
      company_id,
      sort = 'employee_no',
      direction = 'asc',
      limit = 1000,
      offset = 0,
    } = params

    const sortSpec = WorkerService.EMPLOYEE_SORT_MAP[sort] ?? WorkerService.EMPLOYEE_SORT_MAP.employee_no

    // Search across first/middle/last name + employee_no. `or()` on the
    // employees query cannot reference embedded profile columns (PGRST100 —
    // verified against the live API), so matching profile ids are resolved in
    // a first query against `profiles` (own columns — or() works there) and
    // folded in via `profile_id.in.(...)`. The match cap keeps the URL within
    // header limits (~200 UUIDs ≈ 7 KB).
    const safeSearch = search ? sanitizeOrFilterValue(search) : ''
    let profileIdFilter: string | null = null
    if (safeSearch) {
      const { data: matched, error: searchError } = await client
        .from('profiles')
        .select('id')
        .or(`first_name.ilike.%${safeSearch}%,middle_name.ilike.%${safeSearch}%,last_name.ilike.%${safeSearch}%`)
        .limit(200)
      if (searchError) {
        throw new Error(searchError.message)
      }
      const ids = (matched || []).map((p: { id: string }) => p.id)
      profileIdFilter = ids.length > 0 ? `profile_id.in.(${ids.join(',')})` : null
    }

    let query = client.from('employees').select(
      `id, profile_id, employee_no, employment_status, hired_at, created_at,
       profiles!profile_id!inner(first_name, middle_name, last_name, status),
       deployment!left(company_id, position, department, contract_start, contract_end, status, created_at, company:client_companies(company_name))`,
      { count: 'exact' }
    )

    if (safeSearch) {
      query = query.or(
        profileIdFilter
          ? `employee_no.ilike.%${safeSearch}%,${profileIdFilter}`
          : `employee_no.ilike.%${safeSearch}%`
      )
    }

    // status matches the profile_status enum (Active/Inactive/Suspended) —
    // the master list is the roster, so archived (Inactive) workers are
    // included, not hidden.
    if (status) {
      query = query.eq('profiles.status', status)
    }

    if (company_id) {
      query = query.eq('deployment.company_id', company_id)
    }

    query = query
      .order(sortSpec.column, {
        foreignTable: sortSpec.foreignTable as string | undefined,
        ascending: direction === 'asc',
        nullsFirst: false,
      })
      // Deterministic tiebreaker: employee_no is unique per roster.
      .order('employee_no', { ascending: direction === 'asc' })
      .range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) {
      throw new Error(error.message)
    }

    const formatted = (data || []).map((row: any) => {
      const deployments: any[] = row.deployment || []
      // The embed is unordered; the current assignment is the newest row.
      const deployment = [...deployments].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]
      const profile = row.profiles
      const fullName = [profile?.first_name, profile?.middle_name, profile?.last_name]
        .filter((part: string | null | undefined): part is string => Boolean(part && part.trim()))
        .join(' ')
      return {
        employee_id: row.id,
        employee_no: row.employee_no,
        employment_status: row.employment_status,
        profile_status: profile?.status ?? null,
        full_name: fullName || 'Unnamed Worker',
        company_id: deployment?.company_id ?? null,
        company_name: deployment?.company?.company_name ?? null,
        position: deployment?.position ?? null,
        department: deployment?.department ?? null,
        contract_start: deployment?.contract_start ?? null,
        contract_end: deployment?.contract_end ?? null,
        deployment_status: deployment?.status ?? null,
        deployment_count: deployments.length,
        hired_at: row.hired_at ?? null,
        created_at: row.created_at,
      } as HrEmployeeMasterRow
    })

    return { data: formatted, count }
  }

  /** Client/Factory Master List (US-3.9): all client companies that are not deleted, with worker
   *  rollups derived from `deployment` (embed is scoped under RLS so counts
   *  only include workers the HR caller may read — all of them, for HR roles).
   *
   *  Counts are computed in JS from the embedded rows; a PostgREST aggregate
   *  (count()) over an embed is not available on this api version. When the
   *  requested sort is a computed count, the whole (small reference) table is
   *  fetched before paging so the sort covers every row, not just the page. */
  async listClientMaster(params: {
    accessToken: string
    search?: string
    sort?: HrClientSortColumn
    direction?: HrSortDirection
    limit?: number
    offset?: number
  }): Promise<HrMasterListResult<HrClientMasterRow>> {
    const client = this.hrClient(params.accessToken)

    const { search, sort = 'company_name', direction = 'asc', limit = 1000, offset = 0 } = params

    // Count-based sorts are computed in JS after mapping (aggregate sorts are
    // not expressible in PostgREST order()), so they need the full table
    // first; column sorts can page in SQL directly.
    const countSort = sort === 'active_workers' || sort === 'total_workers'

    let query = client
      .from('client_companies')
      .select(
        `id, company_name, manager_name, address, contact_person, contact_number, created_at,
         deletion_requested_at, deletion_reason,
         deletion_requester:profiles!deletion_requested_by(first_name, last_name),
         deployment(employee_id, status)`,
        { count: 'exact' }
      )
      .is('archived_at', null)

    if (countSort) {
      // Full fetch for the JS sort; paging is applied to the mapped rows below.
      query = query.order('company_name', { ascending: true }).range(0, 9999)
    } else {
      query = query.order('company_name', { ascending: direction === 'asc' }).range(offset, offset + limit - 1)
    }

    if (search) {
      query = query.ilike('company_name', `%${search}%`)
    }

    const { data, error, count } = await query

    if (error) {
      throw new Error(error.message)
    }

    const rows: HrClientMasterRow[] = (data || []).map((row: any) => {
      const deployments: any[] = row.deployment || []
      // Distinct workers, not deployment rows: a worker with several assignments
      // at one client counts once.
      const active = new Set(deployments.filter((d: any) => d.status !== 'Ended').map((d: any) => d.employee_id)).size
      return {
        id: row.id,
        company_name: row.company_name,
        manager_name: row.manager_name ?? null,
        address: row.address ?? null,
        contact_person: row.contact_person ?? null,
        contact_number: row.contact_number ?? null,
        created_at: row.created_at,
        active_workers: active,
        total_workers: new Set(deployments.map((d: any) => d.employee_id)).size,
        deletion_requested_at: row.deletion_requested_at ?? null,
        deletion_reason: row.deletion_reason ?? null,
        deletion_requested_by_name: row.deletion_requester
          ? `${row.deletion_requester.first_name} ${row.deletion_requester.last_name}`.trim()
          : null,
      }
    })

    if (countSort) {
      rows.sort((a, b) => (direction === 'asc' ? a[sort] - b[sort] : b[sort] - a[sort]))
      return { data: rows.slice(offset, offset + limit), count }
    }

    return { data: rows, count }
  }
}
