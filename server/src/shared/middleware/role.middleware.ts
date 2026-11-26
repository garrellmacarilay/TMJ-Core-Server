import { Response, NextFunction } from 'express'
import { createClient } from '@supabase/supabase-js'
import { AuthenticatedRequest } from './auth.middleware'
import {
  hasPermission,
  isTmjRole,
  TmjPermission,
} from '../auth/permissions'

/**
 * Roles that are permitted to operate the HR / admin portal.
 * 'HR Staff', 'HR Manager', and 'Owner' share the administrative workspace;
 * each role's finer-grained permissions (user-account management, compliance
 * monitoring, etc.) are enforced at the individual-feature level.
 */
export const HR_ROLES = ['HR Staff', 'HR Manager', 'Owner'] as const

/**
 * `requireRole` – reusable RBAC middleware.
 *
 * Verifies the authenticated user's `roles.name` against an allow-list and
 * attaches the resolved role name to `req.role`. Mirrors the inline role-check
 * pattern already used in `worker.controller.ts`, but centralised so HR-facing
 * endpoints share one enforcement point instead of duplicating the Supabase
 * lookup in every controller method.
 *
 * Governed category (AGENTS.md): Authentication & sessions / RBAC.
 * This is a new enforcement layer that follows the project's existing pattern;
 * it does not alter the auth middleware or the Supabase Auth configuration.
 */
export function requireRole(allowedRoles: string | string[]) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]

  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    const userId = req.userId
    const accessToken = req.accessToken
    if (!userId || !accessToken) {
      return next(Object.assign(new Error('Authentication required.'), { status: 401 }))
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
      return next(Object.assign(new Error('Profile not found.'), { status: 404 }))
    }

    const roleName = (profile as any).roles?.name as string | null

    if (!roleName || !roles.includes(roleName)) {
      const err = new Error('Access denied. Insufficient permissions.')
      ;(err as any).status = 403
      return next(err)
    }

    // Attach for downstream handlers / audit logging.
    ;(req as any).role = roleName
    // Attach the acting profile id (the HR staff / manager / owner performing
    // the action) so `writeAuditLog` can record who made the change.
    ;(req as any).hrProfileId = (profile as any).id ?? userId
    next()
  }
}

/** Enforce one capability from the authoritative TMJ role-permission matrix. */
export function requirePermission(permission: TmjPermission) {
  return async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!req.userId || !req.accessToken) {
      return next(Object.assign(new Error('Authentication required.'), { status: 401 }))
    }

    const callerClient = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: `Bearer ${req.accessToken}` } } }
    )

    const { data: profile, error } = await callerClient
      .from('profiles')
      .select('id, status, roles(name)')
      .eq('id', req.userId)
      .single()

    const roleName = (profile as any)?.roles?.name
    if (error || !profile || profile.status !== 'Active' || !isTmjRole(roleName)) {
      return next(Object.assign(new Error('Active profile not found.'), { status: 403 }))
    }

    if (!hasPermission(roleName, permission)) {
      return next(Object.assign(new Error('Access denied. Insufficient permissions.'), { status: 403 }))
    }

    req.role = roleName
    req.hrProfileId = profile.id
    next()
  }
}
