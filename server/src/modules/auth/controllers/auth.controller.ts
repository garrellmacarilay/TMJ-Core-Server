import { Request, Response, NextFunction } from 'express'
import { AuthService } from '../services/auth.service'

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
}
