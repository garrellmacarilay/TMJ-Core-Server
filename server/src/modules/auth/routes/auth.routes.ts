import { Router } from 'express'
import { AuthController } from '../controllers/auth.controller'

export const authRouter = Router()
const authController = new AuthController()

// Supabase Status check
authRouter.get('/supabase-status', authController.getStatus)
