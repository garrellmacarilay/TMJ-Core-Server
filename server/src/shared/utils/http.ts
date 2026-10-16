import { Request, Response, NextFunction } from 'express'
import { authenticate, AuthenticatedRequest } from '../middleware/auth.middleware'

export { authenticate, AuthenticatedRequest }

export function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthenticatedRequest, res, next)).catch(next)
  }
}

export function sendSuccess<T>(res: Response, data: T, status: number = 200) {
  res.status(status).json({ success: true, data })
}

export function sendError(res: Response, message: string, status: number = 400, code?: string) {
  res.status(status).json({ success: false, error: message, code })
}