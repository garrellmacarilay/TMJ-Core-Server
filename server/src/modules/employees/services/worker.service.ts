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
} from '../types'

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
}