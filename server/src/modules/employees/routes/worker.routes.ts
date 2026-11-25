import { Router } from 'express'
import { WorkerController } from '../controllers/worker.controller'
import { HrController } from '../controllers/hr.controller'
import { IdCardController } from '../controllers/id-card.controller'
import { CoeController } from '../controllers/coe.controller'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requireRole } from '../../../shared/middleware/role.middleware'

export const workerRouter = Router()
const controller = new WorkerController()
const hrController = new HrController()
const idCardController = new IdCardController()
const coeController = new CoeController()

// All routes require authentication.
workerRouter.use(authenticate)

// Worker self-service routes (Employee role).
workerRouter.get('/dashboard', requireRole('Employee'), controller.getDashboard)
workerRouter.patch('/notifications/:id/read', requireRole('Employee'), controller.markNotificationRead)

// HR Staff / HR Manager / Owner: Deployment Records CRUD (US-3.1).
// Protected by `requireRole` so only HR operational roles can read or mutate
// worker deployment records; every action is recorded in the `logs` audit table.
const hrRoles = ['HR Staff', 'HR Manager', 'Owner']

workerRouter.get('/employees', requireRole(hrRoles), hrController.list)
workerRouter.get('/employees/compliance/overview', requireRole(hrRoles), hrController.complianceOverview)
// US-4.4: persistent compliance alerts (literal segment — precedes '/employees/:id').
workerRouter.get('/employees/compliance/alerts', requireRole(hrRoles), hrController.complianceAlerts)
// US-4.5: analytics dashboard (literal segment — precedes '/employees/:id').
workerRouter.get('/employees/analytics', requireRole(hrRoles), hrController.analytics)
// TMJ-119: the Contract Renewals drill-down is exclusive to the Agency Owner.
// Managers keep the shared analytics KPI, but cannot open this dedicated view.
workerRouter.get('/employees/contract-renewals', requireRole('Owner'), hrController.contractRenewals)
workerRouter.get('/employees/reference', requireRole(hrRoles), hrController.reference)
// US-3.9: Master Lists (literal segments — must precede '/employees/:id').
workerRouter.get('/employees/master/employees', requireRole(hrRoles), hrController.employeeMasterList)
workerRouter.get('/employees/master/companies', requireRole(hrRoles), hrController.clientMasterList)
workerRouter.get('/employees/:id', requireRole(hrRoles), hrController.get)
workerRouter.post('/employees', requireRole(hrRoles), hrController.create)
workerRouter.put('/employees/:id', requireRole(hrRoles), hrController.update)
workerRouter.patch('/employees/:id/archive', requireRole(hrRoles), hrController.archive)
workerRouter.patch('/employees/:id/requirements/:requirementId', requireRole(hrRoles), hrController.updateRequirement)

// US-3.5: Trainee / Regular ID template generation. `preview` returns the
// auto-populated payload for the live preview modal; `generate` produces the
// printable PDF and records the event in the audit trail.
workerRouter.get('/employees/:id/id-card', requireRole(hrRoles), idCardController.preview)
workerRouter.post('/employees/:id/id-card', requireRole(hrRoles), idCardController.generate)

// US-3.6: Certificate of Employment generation.
workerRouter.get('/employees/:id/coe', requireRole(hrRoles), coeController.preview)
workerRouter.post('/employees/:id/coe', requireRole(hrRoles), coeController.generate)

export default workerRouter
