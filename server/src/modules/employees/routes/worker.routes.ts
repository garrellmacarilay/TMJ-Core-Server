import { Router } from 'express'
import { WorkerController } from '../controllers/worker.controller'
import { HrController } from '../controllers/hr.controller'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requireRole } from '../../../shared/middleware/role.middleware'

export const workerRouter = Router()
const controller = new WorkerController()
const hrController = new HrController()

// All routes require authentication.
workerRouter.use(authenticate)

// Worker self-service routes (Employee role).
workerRouter.get('/dashboard', controller.getDashboard)
workerRouter.patch('/notifications/:id/read', controller.markNotificationRead)

// HR Staff / HR Manager / Owner: Deployment Records CRUD (US-3.1).
// Protected by `requireRole` so only HR operational roles can read or mutate
// worker deployment records; every action is recorded in the `logs` audit table.
const hrRoles = ['HR Staff', 'HR Manager', 'Owner']

workerRouter.get('/employees', requireRole(hrRoles), hrController.list)
workerRouter.get('/employees/reference', requireRole(hrRoles), hrController.reference)
workerRouter.get('/employees/:id', requireRole(hrRoles), hrController.get)
workerRouter.post('/employees', requireRole(hrRoles), hrController.create)
workerRouter.put('/employees/:id', requireRole(hrRoles), hrController.update)
workerRouter.patch('/employees/:id/archive', requireRole(hrRoles), hrController.archive)
workerRouter.patch('/employees/:id/requirements/:requirementId', requireRole(hrRoles), hrController.updateRequirement)

export default workerRouter
