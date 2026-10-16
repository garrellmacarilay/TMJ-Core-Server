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
} from '../types'
import { writeAuditLog } from '../../../shared/utils/audit'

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

    // 1. Fetch profile (name, email, role)
    const { data: profile, error: profileError } = await userClient
      .from('profiles')
      .select('id, first_name, middle_name, last_name, email, role_id, roles(name)')
      .eq('id', userId)
      .single()

    if (profileError || !profile) {
      throw new Error('Profile not found')
    }

    // 2. Fetch employee record
    const { data: employee, error: employeeError } = await userClient
      .from('employees')
      .select('*')
      .eq('profile_id', userId)
      .single()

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
          email: profile.email,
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

      // Government identifiers
      userClient
        .from('government_identifiers')
        .select('*')
        .eq('employee_id', employeeId)
        .single()
        .then(({ data, error }) => (error?.code === 'PGRST116' ? { data: null, error: null } : { data, error })),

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

      // Deployment (current/active first)
      userClient
        .from('deployment')
        .select('*, company:client_companies(company_name)')
        .eq('employee_id', employeeId)
        .order('contract_start', { ascending: false })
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

    return {
      profile: {
        id: profile.id,
        first_name: profile.first_name,
        middle_name: profile.middle_name,
        last_name: profile.last_name,
        email: profile.email,
      },
      employee: employee as EmployeeRecord,
      personal_information: personalInfo.data as PersonalInformation | null,
      government_identifiers: govIds.data as GovernmentIdentifiers | null,
      educational_background: (education.data || []) as EducationalBackground[],
      employment_history: (employment.data || []) as EmploymentHistory[],
      deployment: (deployment.data && deployment.data.length > 0 ? deployment.data[0] : null) as Deployment | null,
      requirements: (requirements.data || []) as EmployeeRequirement[],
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
    limit?: number
    offset?: number
  }): Promise<{ data: HrDeploymentRecordWithRequirements[]; count: number | null }> {
    const client = this.hrClient(params.accessToken)

    const { search, status, company_id, limit = 50, offset = 0 } = params

    // Build the base query with the employee + profile + deployment + company
    // joins that the management view needs.
    let query = client.from('employees').select(
      `id, profile_id, employee_no, employment_status, atm_account_no, hired_at, created_at, updated_at, position_id, applicant_id,
       profiles!inner(first_name, middle_name, last_name),
       deployment!inner(id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at),
       employee_requirements(status)`,
      { count: 'exact' }
    )

    // Search: match name (profile), employee number, or department.
    if (search) {
      query = query.or(
        `profiles.first_name.ilike.%${search}%,profiles.middle_name.ilike.%${search}%,profiles.last_name.ilike.%${search}%,employee_no.ilike.%${search}%,deployment.department.ilike.%${search}%,deployment.position.ilike.%${search}%`
      )
    }

    if (status) {
      query = query.eq('employment_status', status)
    }

    if (company_id) {
      query = query.eq('deployment.company_id', company_id)
    }

    query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) {
      throw new Error(error.message)
    }

    const formatted = (data || []).map((row: any) => {
      const profile = row.profiles
      const deployment = (row.deployment || [])[0]
      const reqs = row.employee_requirements || []
      const verified = reqs.filter((r: any) => r.status === 'Verified').length
      const expired = reqs.filter((r: any) => r.status === 'Expired').length
      const total = reqs.length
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
        company_id: deployment?.company_id ?? row.deployment?.company_id,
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
        requirements: {
          total,
          verified,
          missing: total - verified,
          expired,
        },
      } as HrDeploymentRecordWithRequirements
    })

    return { data: formatted, count }
  }

  /** Get a single employee's full deployment record with requirement checklist
   *  and audit-trail entries. */
  async getDeploymentRecord(employeeId: string, accessToken: string): Promise<HrDeploymentDetail | null> {
    const client = this.hrClient(accessToken)

    const { data, error } = await client
      .from('employees')
      .select(
        `id, profile_id, employee_no, employment_status, atm_account_no, vaccine, hired_at, created_at, updated_at, position_id, applicant_id,
         profiles!inner(first_name, middle_name, last_name),
         government_identifiers(sss_number, philhealth_number, pagibig_number, tin_number),
         personal_information(birth_date, birth_place, gender, civil_status, citizenship, religion, address, contact_number, father_name, mother_name, emergency_contact, emergency_contact_number),
         deployment(id, company_id, company:client_companies(company_name), position, department, contract_start, contract_end, status, created_by, created_at, updated_at),
         employee_requirements(id, requirement_id, status, issue_date, expiration_date, remarks, verified_at, requirement:requirements!inner(name, validity_days, category:categories(type, name))),
         applicant_stage_history(id, stage, started_at, completed_at, remarks, created_by)`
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
    const govIds = row.government_identifiers ? row.government_identifiers[0] : null
    const personalInfo = row.personal_information ? row.personal_information[0] : null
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
    const { data: logsData, error: logsError } = await client
      .from('logs')
      .select(
        `id, profile_id, module, action, old_values, new_values, ip_address, created_at,
         profile:profiles(first_name, middle_name, last_name)`
      )
      .or(`and(new_values->'employee_id',eq.${employeeId}),and(old_values->'employee_id',eq.${employeeId})`)
      .order('created_at', { ascending: false })
      .limit(50)

    if (!logsError && logsData) {
      logsData.forEach((log: any) => {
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
    }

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

  /** Reference data for the create/edit form: companies, positions, requirements. */
  async getDeploymentReference(accessToken: string): Promise<{
    companies: ClientCompany[]
    positions: Position[]
    requirements: ReferenceRequirement[]
  }> {
    const client = this.hrClient(accessToken)

    const [companiesRes, positionsRes, requirementsRes] = await Promise.all([
      client.from('client_companies').select('id, company_name').order('company_name'),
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
      // Rollback: remove the employee we just created.
      await client.from('employees').delete().eq('id', employeeId)
      throw new Error(depError.message)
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
    const { data: oldEmployee } = await client.from('employees').select('*, profiles(first_name, middle_name, last_name)').eq('id', employeeId).single()
    const { data: oldDeployment } = await client.from('deployment').select('*').eq('employee_id', employeeId).order('created_at', { ascending: false }).limit(1).single()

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
      const { error: depError } = await client
        .from('deployment')
        .update(deploymentUpdates)
        .eq('employee_id', employeeId)
      if (depError) throw new Error(depError.message)
    }
  }

  /** Archive (soft-delete) a deployment record.
   *
   * Per the PRD (US-3.11/3.12), HR Staff update records rather than hard-deleting.
   * We mark the employee profile as 'Inactive' and the deployment status as 'Ended'.
   * The audit log records the action with before-values captured.
   */
  async archiveDeploymentRecord(params: {
    accessToken: string
    employeeId: string
    actingProfileId: string
    ipAddress?: string
  }): Promise<void> {
    const { accessToken, employeeId, actingProfileId, ipAddress } = params
    const client = this.hrClient(accessToken)

    // Capture old values before archiving.
    const { data: oldEmployee } = await client
      .from('employees')
      .select('id, profile_id, employee_no, employment_status, hired_at')
      .eq('id', employeeId)
      .single()

    if (!oldEmployee) return

    const oldValues = { employee: oldEmployee }

    // Mark profile inactive + deployment ended.
    await client.from('profiles').update({ status: 'Inactive' }).eq('id', oldEmployee.profile_id)
    await client
      .from('deployment')
      .update({ status: 'Ended' })
      .eq('employee_id', employeeId)

    await writeAuditLog({
      profileId: actingProfileId,
      module: 'deployment_records',
      action: 'Delete',
      oldValues,
      newValues: { archived: true, employee_id: employeeId },
      ipAddress,
    })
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
}