import { Router } from 'express'
import { AuthController } from '../controllers/auth.controller'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requireRole } from '../../../shared/middleware/role.middleware'

export const authRouter = Router()
const authController = new AuthController()

// Supabase Status check
authRouter.get('/supabase-status', authController.getStatus)

// Protected routes (require authentication)
authRouter.use(authenticate)

authRouter.get('/password-change-required', authController.checkPasswordChange)
authRouter.post('/change-password', authController.changePassword)

/**
 * Confirm the authenticated session belongs to an HR operational role.
 * Guarded by `authenticate` (Bearer token verification); the role lookup
 * is performed server-side so the client cannot fake authorization.
 */
authRouter.get('/validate-hr-role', authController.validateHrRole)

// -------------------------------------------------------------------------
// US-4.6: Manage User Accounts & Roles
// Account management is restricted to HR Manager / Owner (the roles the PRD
// assigns user-account management to); HR Staff cannot mint or delete
// accounts. Routes are registered under /api/auth/* — mounted at app.ts as
// app.use('/api', authRouter) so the full paths are /api/auth/users*.
// -------------------------------------------------------------------------
const accountAdminRoles = ['HR Manager', 'Owner']

// Roles are readable by anyone who can already operate the admin portal
// (the create/edit forms need the role list).
authRouter.get('/users/roles', requireRole(['HR Staff', 'HR Manager', 'Owner']), authController.listRoles)

authRouter.get('/users', requireRole(accountAdminRoles), authController.listUsers)
authRouter.post('/users', requireRole(accountAdminRoles), authController.createUser)
authRouter.put('/users/:id', requireRole(accountAdminRoles), authController.updateUser)
authRouter.patch('/users/:id/deactivate', requireRole(accountAdminRoles), authController.deactivateUser)
authRouter.patch('/users/:id/reactivate', requireRole(accountAdminRoles), authController.reactivateUser)
authRouter.delete('/users/:id', requireRole(accountAdminRoles), authController.deleteUser)
