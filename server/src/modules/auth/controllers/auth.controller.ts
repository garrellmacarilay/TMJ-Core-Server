import { Request, Response, NextFunction } from 'express'
import { AuthService } from '../services/auth.service'
import { authenticate, AuthenticatedRequest } from '../../../shared/middleware/auth.middleware'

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
