import { Router } from 'express'
import { AuthController } from '../controllers/auth.controller'
import { authenticate } from '../../../shared/middleware/auth.middleware'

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
