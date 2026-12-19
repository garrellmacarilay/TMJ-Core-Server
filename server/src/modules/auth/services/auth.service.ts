import { supabase } from '../../../config/supabase'
import { z } from 'zod'
import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import { purgeDeletedFiles } from '../../../shared/storage/deleted-files'
import { PERSON_NAME, PERSON_NAME_MESSAGE } from '../../../shared/utils/validation'

/** US-4.6 AC1: account creation input. Password strength is enforced here
 *  (the PRD requires password-strength validation at signup) and email is
 *  validated against a basic format so a malformed address fails fast
 *  instead of surfacing as a Supabase auth error. */
export const createUserSchema = z.object({
  email: z.string().email('A valid email address is required'),
  // Matches the Supabase Auth password policy (Gar, 2026-12-11): 8+ characters with letters and digits.
  password: z.string().min(8, 'Password must be at least 8 characters').regex(/^(?=.*[A-Za-z])(?=.*\d)/, 'Password must include letters and numbers'),
  first_name: z.string().min(1, 'First name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE),
  middle_name: z.string().regex(PERSON_NAME, PERSON_NAME_MESSAGE).nullable().optional(),
  last_name: z.string().min(1, 'Last name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE),
  role_id: z.string().uuid('A valid role is required'),
  // Matches the `profile_status` enum (migration 00001) — a bad value would
  // otherwise surface as a Postgres 22P02 500 instead of a clean 400.
  status: z.enum(['Active', 'Inactive', 'Suspended']).optional(),
})

export type CreateUserInput = z.infer<typeof createUserSchema>

/** US-4.6 AC2: account edit input. All fields optional — only the fields
 *  present in the payload are touched (see AuthService.updateUser). */
export const updateUserSchema = z.object({
  first_name: z.string().min(1, 'First name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE).optional(),
  middle_name: z.string().regex(PERSON_NAME, PERSON_NAME_MESSAGE).nullable().optional(),
  last_name: z.string().min(1, 'Last name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE).optional(),
  role_id: z.string().uuid('A valid role is required').optional(),
  // Matches the `profile_status` enum (migration 00001).
  status: z.enum(['Active', 'Inactive', 'Suspended']).optional(),
})

export type UpdateUserInput = z.infer<typeof updateUserSchema>

/**
 * Service-role Supabase client (US-4.6: user account management).
 *
 * User account creation and deactivation need privileges the HR caller's
 * Bearer token does not carry:
 *  - `auth.admin.createUser` / `auth.admin.updateUserById` require the
 *    `service_role` key (verified live: the anon key returns
 *    `not_admin` for every admin endpoint).
 *  - `profiles` has no insert policy that admits a row for a user that does
 *    not yet exist (the only insert policy is `profiles_insert_self`, which
 *    requires `auth.uid() = id` — the server has no token for the user it is
 *    creating).
 *
 * The key is read from the environment and never committed (AGENTS.md: "Never
 * expose secrets"). When it is absent the service throws so the caller gets a
 * 503 instead of a silently-failed create.
 */
function serviceRoleClient() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured — user account management is unavailable.')
  }
  const { createClient } = require('@supabase/supabase-js')
  return createClient(url, key)
}

const KEPT_RECORDS = 'This account is linked to records that must be kept. Deactivate it instead.'

/** Database refusals of delete_user_account(), as the HR Manager sees them. */
const DELETE_ERRORS: Record<string, [number, string]> = {
  TM004: [409, 'This person has a worker record, which must be kept. Archive the worker and deactivate the account instead.'],
  TM006: [409, 'This application contains a document from another account. Have it checked before deleting anything.'],
  // A row that restricts deletion, such as a contract extension this staff member recorded.
  '23503': [409, KEPT_RECORDS],
  '23001': [409, KEPT_RECORDS],
  P0002: [404, 'User account not found'],
  TM005: [403, 'You are not allowed to delete this account.'],
}

export class AuthService {
  async checkDatabaseConnection() {
    const { data, error } = await supabase
      .from('test_connection')
      .select('*')
      .limit(1)

    if (error) {
      throw new Error(error.message)
    }

    return data
  }

  /**
   * US-4.6 AC1: create a system user account (auth row + profile row + role).
   *
   * The auth row is created via `auth.admin.createUser` so the user is
   * immediately usable (email confirmed server-side, no confirmation email
   * gating the account open).
   *
   * The profile row is then UPSERTED with the chosen role: the
   * `handle_new_user` trigger (migration 00001) inserts a profile for EVERY
   * new `auth.users` row — including admin-created ones — defaulting the role
   * to 'Applicant', which would be wrong for HR accounts and would make a
   * plain INSERT fail with a duplicate-key error. The upsert covers both
   * worlds: it updates the trigger-created row's role/name/status, or inserts
   * the row when no trigger fired.
   */
  async createUser(params: {
    email: string
    password: string
    first_name: string
    middle_name?: string | null
    last_name: string
    role_id: string
    status?: string
  }): Promise<string> {
    const sb = serviceRoleClient()

    const { data: authUser, error: createError } = await sb.auth.admin.createUser({
      email: params.email,
      password: params.password,
      email_confirm: true,
      user_metadata: {
        first_name: params.first_name,
        last_name: params.last_name,
      },
    })

    if (createError || !authUser?.user) {
      throw new Error(createError?.message || 'Failed to create user account.')
    }

    const userId = authUser.user.id

    // Upsert the profile with the chosen role. Runs under the service-role
    // client (bypasses `profiles_insert_self`, which only admits a row whose
    // id matches the caller's own auth.uid(); the trigger-created row, when
    // present, is updated in place to the intended role).
    const { error: profileError } = await sb
      .from('profiles')
      .upsert(
        {
          id: userId,
          role_id: params.role_id,
          first_name: params.first_name,
          middle_name: params.middle_name ?? null,
          last_name: params.last_name,
          status: params.status ?? 'Active',
        },
        { onConflict: 'id' }
      )

    if (profileError) {
      // The auth user was created but has no usable profile — roll back the
      // auth row so the system never leaves an orphaned account. (Deleting
      // the auth user cascade-deletes any trigger-created profile via the
      // profiles.id FK.)
      await sb.auth.admin.deleteUser(userId)
      throw new Error(`Failed to create user profile: ${profileError.message}`)
    }

    return userId
  }

  /**
   * US-4.6 AC2: deactivate / reactivate a user account.
   *
   * Deactivation is a SOFT state change — the auth user is disabled (they
   * cannot sign in) and the profile status is set to 'Inactive'. The row and
   * its history are preserved for audit (contrast with `deleteUser`, which is
   * a hard delete and a separate, Manager-only action).
   */
  async deactivateUser(userId: string): Promise<void> {
    const sb = serviceRoleClient()

    const { error: authError } = await sb.auth.admin.updateUserById(userId, { banned_until: '2099-01-01T00:00:00.000Z' })
    if (authError) throw new Error(authError.message)

    const { error: profileError } = await sb
      .from('profiles')
      .update({ status: 'Inactive' })
      .eq('id', userId)
    if (profileError) throw new Error(profileError.message)
  }

  async reactivateUser(userId: string): Promise<void> {
    const sb = serviceRoleClient()

    const { error: authError } = await sb.auth.admin.updateUserById(userId, { banned_until: null })
    if (authError) throw new Error(authError.message)

    const { error: profileError } = await sb
      .from('profiles')
      .update({ status: 'Active' })
      .eq('id', userId)
    if (profileError) throw new Error(profileError.message)
  }

  /**
   * US-4.6 AC1: list every system user account for the User Accounts view.
   *
   * Email is NOT joinable through PostgREST — the `auth` schema is not
   * exposed to the REST API (live-verified: `profiles.select('...,
   * auth.users(email)')` fails PGRST100), so the profiles query (roles
   * embed) and the email map (auth.admin.listUsers, service_role only)
   * are fetched separately and merged by id.
   *
   * Returns rows sorted by created_at desc (newest first) so the most recent
   * accounts surface at the top of the management list.
   */
  async listUsers(): Promise<Array<{
    id: string
    email: string | null
    first_name: string
    middle_name: string | null
    last_name: string
    role_id: string
    role_name: string
    status: string
    created_at: string
  }>> {
    const sb = serviceRoleClient()

    const [profilesResult, authUsersResult] = await Promise.all([
      sb
        .from('profiles')
        .select('id, first_name, middle_name, last_name, role_id, status, created_at, roles(id, name)')
        .order('created_at', { ascending: false }),
      // listUsers() pages through all auth users (1,000 per page by default
      // is not a param here — supabase-js caps at 50/page for listUsers, so
      // paginate explicitly; the account list is small, but the loop keeps
      // it correct past one page).
      (async () => {
        const perPage = 50
        const emailById = new Map<string, string>()
        for (let page = 1; page <= 100; page += 1) {
          const { data, error } = await sb.auth.admin.listUsers({ page, perPage })
          if (error) throw new Error(`Failed to load account emails: ${error.message}`)
          for (const u of data.users) emailById.set(u.id, u.email ?? '')
          if (data.users.length < perPage) break
        }
        return emailById
      })(),
    ])

    if (profilesResult.error) {
      throw new Error(`Failed to load user accounts: ${profilesResult.error.message}`)
    }

    const emailById = await authUsersResult

    // Imported workers (Excel import) have a profile but no login yet. They are not user accounts, so they are not
    // listed here: the activate/deactivate/edit actions of this page act on the login.
    return (profilesResult.data ?? []).filter((row: any) => emailById.has(row.id)).map((row: any) => ({
      id: row.id,
      email: emailById.get(row.id) || null,
      first_name: row.first_name,
      middle_name: row.middle_name ?? null,
      last_name: row.last_name,
      role_id: row.role_id,
      role_name: row.roles?.name ?? 'Applicant',
      status: row.status,
      created_at: row.created_at,
    }))
  }

  /**
   * US-4.6 AC2: update a user's profile name and/or role.
   *
   * Only the fields present in `params` are touched — the caller may correct a
   * name without changing the role, or reassign a role without touching the
   * name. The auth row's `user_metadata` is kept in sync with the profile name
   * so the session carries the corrected name on the next token refresh.
   */
  async updateUser(params: {
    userId: string
    first_name?: string
    middle_name?: string | null
    last_name?: string
    role_id?: string
    status?: string
  }): Promise<void> {
    const sb = serviceRoleClient()

    const profilePatch: Record<string, unknown> = {}
    if (params.first_name !== undefined) profilePatch.first_name = params.first_name
    if (params.middle_name !== undefined) profilePatch.middle_name = params.middle_name
    if (params.last_name !== undefined) profilePatch.last_name = params.last_name
    if (params.role_id !== undefined) profilePatch.role_id = params.role_id
    if (params.status !== undefined) profilePatch.status = params.status

    if (Object.keys(profilePatch).length > 0) {
      const { error: profileError } = await sb
        .from('profiles')
        .update(profilePatch)
        .eq('id', params.userId)
      if (profileError) throw new Error(`Failed to update user profile: ${profileError.message}`)
    }

    // Keep auth user_metadata in sync when the name changed.
    if (params.first_name !== undefined || params.last_name !== undefined) {
      const { data: existing, error: getError } = await sb.auth.admin.getUserById(params.userId)
      if (getError || !existing?.user) {
        throw new Error('Failed to load user for metadata update')
      }
      const meta = { ...(existing.user.user_metadata ?? {}) }
      if (params.first_name !== undefined) meta.first_name = params.first_name
      if (params.last_name !== undefined) meta.last_name = params.last_name
      const { error: metaError } = await sb.auth.admin.updateUserById(params.userId, { user_metadata: meta })
      if (metaError) throw new Error(`Failed to update user metadata: ${metaError.message}`)
    }
  }

  /**
   * US-4.6 AC3: hard-delete a user account. Returns how many stored files of deleted accounts still wait to be removed.
   *
   * delete_user_account() checks the actor, refuses people with a worker record, deletes the account and
   * application, redacts the audit copies and writes the audit row in one transaction. Files are removed only
   * after that commits, so a refused deletion never costs anyone their photo or documents.
   */
  async deleteUser(params: { actorId: string; userId: string; ipAddress?: string }): Promise<number> {
    const { error } = await getSupabaseAdmin().rpc('delete_user_account', {
      p_actor: params.actorId, p_target: params.userId, p_ip: params.ipAddress ?? null,
      p_bucket: process.env.B2_BUCKET ?? null,
    })
    if (error) {
      const [status, message] = DELETE_ERRORS[error.code] ?? [500, 'Unable to delete this account. Please try again.']
      if (status === 500) console.error('[auth] account deletion failed:', error.code, error.message)
      throw Object.assign(new Error(message), { status })
    }

    // The account is already gone, so a cleanup problem is reported, not thrown. Marked files are retried later.
    return purgeDeletedFiles().catch((err) => {
      console.error('[auth] file cleanup after an account deletion failed:', err?.message)
      return 1
    })
  }

  /**
   * Check if user needs to change password on first login
   * Returns true if password_changed_at is null (first login)
   */
  async needsPasswordChange(userId: string, accessToken: string): Promise<boolean> {
    const url = process.env.SUPABASE_URL
    const anonKey = process.env.SUPABASE_ANON_KEY
    if (!url || !anonKey) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables')
    }

    const { createClient } = require('@supabase/supabase-js')
    const callerClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })
    const { data, error } = await callerClient
      .from('profiles')
      .select('password_changed_at')
      .eq('id', userId)
      .single()

    if (error) {
      throw new Error(error.message)
    }

    // If password_changed_at is null, user needs to change password
    return data?.password_changed_at === null
  }

  /** Mark completion after Supabase Auth has changed the caller's password. */
  async changePassword(userId: string, accessToken: string): Promise<void> {
    const url = process.env.SUPABASE_URL
    const anonKey = process.env.SUPABASE_ANON_KEY
    if (!url || !anonKey) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables')
    }

    const { createClient } = require('@supabase/supabase-js')
    const callerClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })
    const { error: profileError } = await callerClient
      .from('profiles')
      .update({ password_changed_at: new Date().toISOString() })
      .eq('id', userId)

    if (profileError) {
      throw new Error(profileError.message)
    }
  }
}
