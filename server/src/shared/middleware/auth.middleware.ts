import { Request, Response, NextFunction } from 'express'
import { supabase } from '../../config/supabase'

export interface AuthenticatedRequest extends Request {
  userId?: string
  userEmail?: string | null
  accessToken?: string
  role?: string
  /** Profile id of the acting HR staff user (set by `requireRole`). */
  hrProfileId?: string
}

/**
 * Verifies the Bearer token on the request against Supabase Auth and attaches
 * the decoded user id to `req.userId`. Does NOT enforce role-level access —
 * that is handled by route handlers / RLS.
 */
export function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : undefined

  if (!token) {
    return next(Object.assign(new Error('Missing Authorization header'), { status: 401 }))
  }

  supabase.auth
    .getUser(token)
    .then(({ data, error }) => {
      if (error || !data.user) {
        return next(Object.assign(new Error('Invalid or expired token'), { status: 401 }))
      }
      req.userId = data.user.id
      req.userEmail = data.user.email ?? null
      req.accessToken = token
      next()
    })
    .catch((err: unknown) => {
      next(Object.assign(new Error('Authentication failed'), { status: 401, cause: err }))
    })
}
