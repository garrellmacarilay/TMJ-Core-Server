import { Router } from 'express'
import { AuthController } from '../controllers/auth.controller'
import { AvatarController } from '../controllers/avatar.controller'
import { avatarUpload } from '../middleware/avatar-upload'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requirePermission } from '../../../shared/middleware/role.middleware'

export const authRouter = Router()
const authController = new AuthController()
const avatarController = new AvatarController()

// Supabase Status check
authRouter.get('/supabase-status', authController.getStatus)

// Protected routes (require authentication)
authRouter.use(authenticate)

authRouter.get('/auth/me', authController.getCurrentUser)
authRouter.patch('/auth/me', requirePermission('account:self'), authController.updateCurrentUser)
// Own profile photo only: the id comes from the verified session, never from the request.
authRouter.get('/auth/me/avatar', requirePermission('account:self'), avatarController.get)
authRouter.put('/auth/me/avatar', requirePermission('account:self'), avatarUpload, avatarController.put)
authRouter.delete('/auth/me/avatar', requirePermission('account:self'), avatarController.remove)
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
// TMJ-120: account management is restricted to HR Manager/Admin. Owner and
// HR Staff cannot list, mint, edit, deactivate, or delete accounts.
// accounts. Routes are registered under /api/auth/* — mounted at app.ts as
// app.use('/api', authRouter) so the full paths are /api/auth/users*.
// -------------------------------------------------------------------------
// The client contract is /api/auth/users*. Capability checks are resolved from
// the centralized matrix rather than repeated role-name arrays.
authRouter.get('/auth/users/roles', requirePermission('users:manage'), authController.listRoles)
authRouter.get('/auth/users', requirePermission('users:manage'), authController.listUsers)
authRouter.post('/auth/users', requirePermission('users:manage'), authController.createUser)
authRouter.put('/auth/users/:id', requirePermission('users:manage'), authController.updateUser)
authRouter.patch('/auth/users/:id/deactivate', requirePermission('users:manage'), authController.deactivateUser)
authRouter.patch('/auth/users/:id/reactivate', requirePermission('users:manage'), authController.reactivateUser)
authRouter.delete('/auth/users/:id', requirePermission('users:manage'), authController.deleteUser)
