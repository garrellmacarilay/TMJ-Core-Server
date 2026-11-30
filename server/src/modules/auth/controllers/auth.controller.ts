import { Request, Response, NextFunction } from 'express'
import { createClient } from '@supabase/supabase-js'
import { AuthService, createUserSchema, updateUserSchema } from '../services/auth.service'
import { authenticate, AuthenticatedRequest } from '../../../shared/middleware/auth.middleware'
import { HR_ROLES } from '../../../shared/middleware/role.middleware'
import { writeAuditLog, getRequestIp } from '../../../shared/utils/audit'
import { isTmjRole, ROLE_PERMISSIONS } from '../../../shared/auth/permissions'
import { selfProfileSchema } from '../../../shared/utils/zod'

/** TMJ-120: HR Manager/Admin is the only role allowed to manage accounts. */
const MANAGE_ACCOUNT_ROLES = ['HR Manager']

export class AuthController {
  private authService = new AuthService()

  /** Caller-token client. TMJ-121 revoked anon access to roles/profiles, so
   *  account-management reads must run as the signed-in HR Manager (RLS applies). */
  private caller(req: AuthenticatedRequest) {
    return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${req.accessToken}` } },
    })
  }

  /** Return the authoritative active profile, role, and capability set. */
  getCurrentUser = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.userId || !req.accessToken) {
        res.status(401).json({ success: false, error: 'Not authenticated' })
        return
      }

      const callerClient = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_ANON_KEY!,
        { global: { headers: { Authorization: `Bearer ${req.accessToken}` } } }
      )
      const { data: profile, error } = await callerClient
        .from('profiles')
        .select('id, first_name, middle_name, last_name, status, password_changed_at, roles(name)')
        .eq('id', req.userId)
        .single()

      const roleName = (profile as any)?.roles?.name
      if (error || !profile || !isTmjRole(roleName)) {
        res.status(404).json({ success: false, error: 'Profile not found' })
        return
      }
      if (profile.status !== 'Active') {
        res.status(403).json({ success: false, error: 'Account is not active' })
        return
      }

      res.json({
        success: true,
        data: {
          id: profile.id,
          email: req.userEmail,
          first_name: profile.first_name,
          middle_name: profile.middle_name,
          last_name: profile.last_name,
          status: profile.status,
          role: roleName,
          permissions: ROLE_PERMISSIONS[roleName],
          password_change_required: profile.password_changed_at === null,
        },
      })
    } catch (error) {
      next(error)
    }
  }

  /**
   * PATCH /api/auth/me  { first_name, middle_name?, last_name }
   * Self-service name update (account:self). Runs under the caller's token:
   * the TMJ-121 column grant limits authenticated updates on profiles to
   * identity columns, and `profiles_update_own_identity` limits the row.
   */
  updateCurrentUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = selfProfileSchema.safeParse(req.body)
      if (!parsed.success) {
        res.status(400).json({ success: false, error: parsed.error.issues[0].message })
        return
      }
      const callerClient = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
        global: { headers: { Authorization: `Bearer ${req.accessToken}` } },
      })
      const { data: before } = await callerClient
        .from('profiles').select('first_name, middle_name, last_name').eq('id', req.userId!).single()
      const { data, error } = await callerClient
        .from('profiles')
        .update(parsed.data)
        .eq('id', req.userId!)
        .select('id, first_name, middle_name, last_name')
        .single()
      if (error || !data) throw new Error(error?.message || 'Profile not found')

      await writeAuditLog({
        profileId: req.userId!,
        module: 'profiles',
        action: 'Update',
        oldValues: before,
        newValues: parsed.data,
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })
      res.json({ success: true, data })
    } catch (error) {
      next(error)
    }
  }

  getStatus = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.authService.checkDatabaseConnection()
      res.json({ connected: true, data })
    } catch (err) {
      next(err)
    }
  }

  /**
   * Check if authenticated user needs to change password on first login
   */
  checkPasswordChange = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId
      if (!userId) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }

      const needsChange = await this.authService.needsPasswordChange(userId, req.accessToken!)
      res.json({ needsPasswordChange: needsChange })
    } catch (err) {
      next(err)
    }
  }

  /**
   * Validate that the authenticated user has an HR operational role
   * (HR Staff, HR Manager, or Owner). Used by the admin portal to confirm
   * access-control scope on every page load / heartbeat.
   *
   * This endpoint serves as the login session audit point for HR Manager/Admin:
   * when an admin successfully authenticates and their role is validated,
   * we log this privilege verification event to the audit trail with 'Login'
   * action, satisfying the "Audit login sessions" acceptance criterion.
   */
  validateHrRole = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId
      const accessToken = req.accessToken
      if (!userId || !accessToken) {
        res.status(401).json({ success: false, error: 'Not authenticated' })
        return
      }

      const callerClient = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
      })

      const { data: profile, error } = await callerClient
        .from('profiles')
        .select('roles(name)')
        .eq('id', userId)
        .single()

      if (error || !profile) {
        res.status(404).json({ success: false, error: 'Profile not found' })
        return
      }

      const roleName = (profile as any).roles?.name as string | null
      const authorized = roleName && HR_ROLES.includes(roleName as any)

      // Audit login sessions (US-4.0 AC3). The credential check itself is
      // performed by Supabase Auth (signInWithPassword) before this endpoint
      // is ever reached — by the time we validate privileges the session is
      // already established, so this audit write is deliberately best-effort:
      // a failed audit row must not be able to roll back or block a login
      // that Supabase has already committed.
      if (authorized) {
        writeAuditLog({
          profileId: userId,
          module: 'auth',
          action: 'Login',
          newValues: { role: roleName, user_id: userId },
          ipAddress: getRequestIp(req),
          accessToken: req.accessToken,
        }).catch((err) => {
          console.error('[auth] login-session audit write failed (non-fatal):', err)
        })
      }

      res.json({
        success: true,
        authorized,
        role: roleName,
        allowedRoles: HR_ROLES,
      })
    } catch (err) {
      next(err)
    }
  }

  /**
   * Change user's password and mark password_changed_at
   */
  changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId

      if (!userId || !req.accessToken) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }

      await this.authService.changePassword(userId, req.accessToken)
      res.json({ success: true, message: 'Password changed successfully' })
    } catch (err) {
      next(err)
    }
  }

  // -------------------------------------------------------------------------
  // US-4.6: Manage User Accounts & Roles
  // -------------------------------------------------------------------------

  /** List every user account with its role and status (US-4.6 AC1). */
  listUsers = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const users = await this.authService.listUsers()
      res.json({ success: true, data: { users } })
    } catch (err) {
      next(err)
    }
  }

  /** List the assignable roles (US-4.6 AC2 — role-based permissions). */
  listRoles = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { data, error } = await this.caller(req).from('roles').select('id, name').order('name')
      if (error) throw new Error(`Failed to load roles: ${error.message}`)
      res.json({ success: true, data: { roles: data } })
    } catch (err) {
      next(err)
    }
  }

  /**
   * Create a user account with a role assignment (US-4.6 AC1 + AC2).
   *
   * Audit policy: this is a MUTATION, so the audit write is FATAL on failure —
   * a failed audit insert aborts the response (500) so a creation is never
   * reported as successful without its audit row (same discipline as US-3.11
   * record mutations). Note the order: the account is committed first, then
   * audited — if the audit insert fails the account already exists and the
   * caller sees an error (the known non-atomicity of sequential writes); a
   * retry reports the duplicate instead of silently skipping the audit. The
   * acting manager's Bearer token (req.accessToken) routes the insert
   * through RLS.
   */
  createUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actorId = req.userId
      if (!actorId) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }

      const parsed = createUserSchema.safeParse(req.body)
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account payload' })
        return
      }

      // Resolve the role name for the audit row before creating anything.
      const { data: roleRow, error: roleError } = await this.caller(req)
        .from('roles')
        .select('id, name')
        .eq('id', parsed.data.role_id)
        .single()
      if (roleError || !roleRow) {
        res.status(400).json({ error: 'Unknown role selected' })
        return
      }

      const userId = await this.authService.createUser(parsed.data)

      await writeAuditLog({
        profileId: actorId,
        module: 'user_management',
        action: 'Create',
        newValues: {
          created_user_id: userId,
          email: parsed.data.email,
          first_name: parsed.data.first_name,
          middle_name: parsed.data.middle_name ?? null,
          last_name: parsed.data.last_name,
          role_id: parsed.data.role_id,
          role_name: roleRow.name,
        },
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })

      res.status(201).json({ success: true, data: { user_id: userId } })
    } catch (err) {
      next(err)
    }
  }

  /**
   * Edit a user account's name, role, or status (US-4.6 AC2).
   * The controller snapshots the existing profile first so the audit row
   * carries a before/after diff (the US-3.11 discipline).
   */
  updateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actorId = req.userId
      const targetId = req.params.id as string
      if (!actorId) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }

      const parsed = updateUserSchema.safeParse(req.body)
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account payload' })
        return
      }

      // Snapshot the target account before mutating (audit before/after).
      const { data: before, error: beforeError } = await this.caller(req)
        .from('profiles')
        .select('id, first_name, middle_name, last_name, role_id, status, roles(name)')
        .eq('id', targetId)
        .single()
      if (beforeError || !before) {
        res.status(404).json({ error: 'User account not found' })
        return
      }

      await this.authService.updateUser({ userId: targetId, ...parsed.data })

      // Resolve the new role name when the role changed, for the audit row.
      let newRoleName: string | null = null
      if (parsed.data.role_id) {
        const { data: roleRow } = await this.caller(req)
          .from('roles')
          .select('name')
          .eq('id', parsed.data.role_id)
          .single()
        newRoleName = roleRow?.name ?? null
      }

      await writeAuditLog({
        profileId: actorId,
        module: 'user_management',
        action: 'Update',
        oldValues: {
          first_name: before.first_name,
          middle_name: before.middle_name,
          last_name: before.last_name,
          role_id: before.role_id,
          role_name: (before as any).roles?.name ?? null,
          status: before.status,
        },
        newValues: {
          user_id: targetId,
          ...(parsed.data.first_name !== undefined ? { first_name: parsed.data.first_name } : {}),
          ...(parsed.data.middle_name !== undefined ? { middle_name: parsed.data.middle_name } : {}),
          ...(parsed.data.last_name !== undefined ? { last_name: parsed.data.last_name } : {}),
          ...(parsed.data.role_id !== undefined ? { role_id: parsed.data.role_id } : {}),
          ...(newRoleName ? { role_name: newRoleName } : {}),
          ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        },
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })

      res.json({ success: true })
    } catch (err) {
      next(err)
    }
  }

  /**
   * Deactivate a user account (US-4.6 AC2) — soft, reversible state change.
   * Self-deactivation is blocked so the last active manager cannot lock
   * themselves out of the system.
   */
  deactivateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actorId = req.userId
      const targetId = req.params.id as string
      if (!actorId) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }
      if (actorId === targetId) {
        res.status(400).json({ error: 'You cannot deactivate your own account.' })
        return
      }

      await this.authService.deactivateUser(targetId)

      await writeAuditLog({
        profileId: actorId,
        module: 'user_management',
        action: 'Update',
        oldValues: { user_id: targetId, status: 'Active' },
        newValues: { user_id: targetId, status: 'Inactive', reason: 'deactivated' },
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })

      res.json({ success: true })
    } catch (err) {
      next(err)
    }
  }

  /** Reactivate a previously deactivated account (US-4.6 AC2). */
  reactivateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actorId = req.userId
      const targetId = req.params.id as string
      if (!actorId) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }

      await this.authService.reactivateUser(targetId)

      await writeAuditLog({
        profileId: actorId,
        module: 'user_management',
        action: 'Update',
        oldValues: { user_id: targetId, status: 'Inactive' },
        newValues: { user_id: targetId, status: 'Active', reason: 'reactivated' },
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })

      res.json({ success: true })
    } catch (err) {
      next(err)
    }
  }

  /**
   * Hard-delete a user account (US-4.6 AC2/AC3). Owner/HR Manager only via
   * the route guard. Self-deletion is blocked (the caller's own session and
   * audit attribution would vanish mid-request).
   */
  deleteUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actorId = req.userId
      const targetId = req.params.id as string
      if (!actorId) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }
      if (actorId === targetId) {
        res.status(400).json({ error: 'You cannot delete your own account.' })
        return
      }

      // Snapshot before the delete so the audit row records what was removed
      // (after the delete the profile row is gone and cannot be re-read).
      const { data: before, error: beforeError } = await this.caller(req)
        .from('profiles')
        .select('id, first_name, middle_name, last_name, role_id, status, roles(name)')
        .eq('id', targetId)
        .single()
      if (beforeError || !before) {
        res.status(404).json({ error: 'User account not found' })
        return
      }

      await this.authService.deleteUser(targetId)

      // FATAL on failure: a failed audit insert aborts the response (500) so
      // the hard delete is never reported as successful without its audit
      // row. The delete is committed first — if the audit then fails the row
      // is already gone and the caller sees an error (the known
      // non-atomicity of sequential writes); the before-snapshot above keeps
      // the removed account's identity in old_values regardless.
      await writeAuditLog({
        profileId: actorId,
        module: 'user_management',
        action: 'Delete',
        oldValues: {
          user_id: before.id,
          email_removed: true,
          first_name: before.first_name,
          middle_name: before.middle_name,
          last_name: before.last_name,
          role_id: before.role_id,
          role_name: (before as any).roles?.name ?? null,
          status: before.status,
        },
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })

      res.json({ success: true })
    } catch (err) {
      next(err)
    }
  }
}
