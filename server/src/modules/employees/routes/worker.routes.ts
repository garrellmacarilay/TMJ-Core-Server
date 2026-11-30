import { Router } from 'express'
import { WorkerController } from '../controllers/worker.controller'
import { HrController } from '../controllers/hr.controller'
import { IdCardController } from '../controllers/id-card.controller'
import { CoeController } from '../controllers/coe.controller'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requirePermission, requireRole } from '../../../shared/middleware/role.middleware'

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

// TMJ-120: role-owned employee surfaces. Owner retains read-only analytics and
// the dedicated renewals drill-down; operational records belong to Staff and
// Manager, while staff document/master-list tools remain Staff-only.
const deploymentRoles = ['HR Staff', 'HR Manager']
const analyticsRoles = ['HR Staff', 'HR Manager', 'Owner']

workerRouter.get('/employees', requireRole(deploymentRoles), hrController.list)
workerRouter.get('/employees/compliance/overview', requireRole(deploymentRoles), hrController.complianceOverview)
// US-4.4: persistent compliance alerts (literal segment — precedes '/employees/:id').
workerRouter.get('/employees/compliance/alerts', requireRole(deploymentRoles), hrController.complianceAlerts)
// US-4.5: analytics dashboard (literal segment — precedes '/employees/:id').
workerRouter.get('/employees/analytics', requireRole(analyticsRoles), hrController.analytics)
// TMJ-121 matrix (Gar, 2026-11-30): Contract Renewals is read-only for every
// role holding contracts:view — Owner, HR Manager, HR Staff.
workerRouter.get('/employees/contract-renewals', requirePermission('contracts:view'), hrController.contractRenewals)
workerRouter.get('/employees/reference', requireRole(deploymentRoles), hrController.reference)
// US-3.9: Master Lists (literal segments — must precede '/employees/:id').
workerRouter.get('/employees/master/employees', requireRole('HR Staff'), hrController.employeeMasterList)
workerRouter.get('/employees/master/companies', requireRole('HR Staff'), hrController.clientMasterList)
workerRouter.get('/employees/:id', requireRole(deploymentRoles), hrController.get)
workerRouter.post('/employees', requireRole(deploymentRoles), hrController.create)
workerRouter.put('/employees/:id', requireRole(deploymentRoles), hrController.update)
// TMJ-121 matrix (Gar, 2026-11-30): archive/restore need workers:archive;
// extensions need contracts:extend; extension history needs contracts:view.
workerRouter.patch('/employees/:id/archive', requirePermission('workers:archive'), hrController.archive)
workerRouter.patch('/employees/:id/restore', requirePermission('workers:archive'), hrController.restore)
workerRouter.post('/employees/:id/contract-extensions', requirePermission('contracts:extend'), hrController.extendContract)
workerRouter.get('/employees/:id/contract-extensions', requirePermission('contracts:view'), hrController.contractExtensions)
workerRouter.patch('/employees/:id/requirements/:requirementId', requireRole(deploymentRoles), hrController.updateRequirement)

// US-3.5: Trainee / Regular ID template generation. `preview` returns the
// auto-populated payload for the live preview modal; `generate` produces the
// printable PDF and records the event in the audit trail.
workerRouter.get('/employees/:id/id-card', requireRole('HR Staff'), idCardController.preview)
workerRouter.post('/employees/:id/id-card', requireRole('HR Staff'), idCardController.generate)

// US-3.6: Certificate of Employment generation.
workerRouter.get('/employees/:id/coe', requireRole('HR Staff'), coeController.preview)
workerRouter.post('/employees/:id/coe', requireRole('HR Staff'), coeController.generate)

export default workerRouter
