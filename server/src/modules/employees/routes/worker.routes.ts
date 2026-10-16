import { Router } from 'express'
import { WorkerController } from '../controllers/worker.controller'
import { authenticate } from '../../../shared/middleware/auth.middleware'

export const workerRouter = Router()
const controller = new WorkerController()

// All routes require authentication and Employee role
workerRouter.use(authenticate)

workerRouter.get('/dashboard', controller.getDashboard)
workerRouter.patch('/notifications/:id/read', controller.markNotificationRead)

export default workerRouter
