import { Request, Response, NextFunction } from 'express'
import { AuthService } from '../services/auth.service'
import { authenticate, AuthenticatedRequest } from '../../../shared/middleware/auth.middleware'
import { supabase } from '../../../config/supabase'
import { HR_ROLES } from '../../../shared/middleware/role.middleware'
import { writeAuditLog, getRequestIp } from '../../../shared/utils/audit'

export class AuthController {
  private authService = new AuthService()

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

      const needsChange = await this.authService.needsPasswordChange(userId)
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
      if (!userId) {
        res.status(401).json({ success: false, error: 'Not authenticated' })
        return
      }

      const { data: profile, error } = await supabase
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
      const { newPassword } = req.body

      if (!userId) {
        res.status(401).json({ error: 'Not authenticated' })
        return
      }

      if (!newPassword || newPassword.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters' })
        return
      }

      await this.authService.changePassword(userId, newPassword)
      res.json({ success: true, message: 'Password changed successfully' })
    } catch (err) {
      next(err)
    }
  }
}
