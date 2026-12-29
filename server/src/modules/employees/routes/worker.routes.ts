import { Router } from 'express'
import { WorkerController } from '../controllers/worker.controller'
import { HrController } from '../controllers/hr.controller'
import { correctStaffRecord } from '../controllers/staff-record.controller'
import { factoryDeletion } from '../controllers/factory-deletion.controller'
import { IdCardController } from '../controllers/id-card.controller'
import { CoeController } from '../controllers/coe.controller'
import { DispatchSlipController } from '../controllers/dispatch-slip.controller'
import { EmployeeImportController } from '../controllers/employee-import.controller'
import { employeeImportUpload } from '../middleware/employee-import-upload'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requirePermission } from '../../../shared/middleware/role.middleware'

export const workerRouter = Router()
const controller = new WorkerController()
const hrController = new HrController()
const idCardController = new IdCardController()
const coeController = new CoeController()
const dispatchSlipController = new DispatchSlipController()
const employeeImportController = new EmployeeImportController()

// All routes require authentication.
workerRouter.use(authenticate)

// Worker self-service routes (Employee role).
workerRouter.get('/dashboard', requirePermission('workers:self'), controller.getDashboard)
workerRouter.patch('/notifications/:id/read', requirePermission('workers:self'), controller.markNotificationRead)

// TMJ-120: role-owned employee surfaces. Owner retains read-only analytics and
// the dedicated renewals drill-down; operational records belong to Staff and
// Manager, while staff document/master-list tools remain Staff-only.

workerRouter.get('/employees', requirePermission('workers:manage'), hrController.list)
workerRouter.get('/employees/compliance/overview', requirePermission('workers:manage'), hrController.complianceOverview)
// US-4.4: persistent compliance alerts (literal segment — precedes '/employees/:id').
workerRouter.get('/employees/compliance/alerts', requirePermission('workers:manage'), hrController.complianceAlerts)
// US-4.5: analytics dashboard (literal segment — precedes '/employees/:id').
workerRouter.get('/employees/analytics', requirePermission('analytics:view'), hrController.analytics)
// TMJ-121 matrix (Gar, 2026-11-30): Contract Renewals is read-only for every
// role holding contracts:view — Owner, HR Manager, HR Staff.
workerRouter.get('/employees/contract-renewals', requirePermission('contracts:view'), hrController.contractRenewals)
workerRouter.get('/employees/reference', requirePermission('workers:manage'), hrController.reference)
// US-3.9: Master Lists (literal segments — must precede '/employees/:id').
workerRouter.get('/employees/master/employees', requirePermission('catalog:manage'), hrController.employeeMasterList)
// workers:manage = HR Staff and HR Manager: the Manager reads this list to decide deletion requests.
workerRouter.get('/employees/master/companies', requirePermission('workers:manage'), hrController.clientMasterList)
// TMJ-123: Staff request a factory deletion, the Manager approves, rejects or deletes directly.
workerRouter.post('/employees/master/companies/:id/deletion/request', requirePermission('catalog:manage'), factoryDeletion('request'))
workerRouter.post('/employees/master/companies/:id/deletion/cancel', requirePermission('catalog:manage'), factoryDeletion('cancel'))
workerRouter.post('/employees/master/companies/:id/deletion/approve', requirePermission('catalog:approve'), factoryDeletion('approve'))
workerRouter.post('/employees/master/companies/:id/deletion/reject', requirePermission('catalog:approve'), factoryDeletion('reject'))
workerRouter.post('/employees/master/companies/:id/deletion/delete', requirePermission('catalog:approve'), factoryDeletion('delete'))
// Excel import (HR Staff only, workers:import). Literal segments — must precede '/employees/:id'. The upload is
// parsed only after the permission check.
workerRouter.get('/employees/import/template', requirePermission('workers:import'), employeeImportController.template)
workerRouter.post('/employees/import/preview', requirePermission('workers:import'), employeeImportUpload, employeeImportController.preview)
workerRouter.post('/employees/import/commit', requirePermission('workers:import'), employeeImportUpload, employeeImportController.commit)
workerRouter.get('/employees/:id', requirePermission('workers:manage'), hrController.get)
workerRouter.post('/employees', requirePermission('workers:manage'), hrController.create)
workerRouter.put('/employees/:id', requirePermission('workers:manage'), hrController.update)
workerRouter.patch('/employees/:id/staff-record', requirePermission('workers:manage'), correctStaffRecord)
// TMJ-121 matrix (Gar, 2026-11-30): archive/restore need workers:archive;
// extensions need contracts:extend; extension history needs contracts:view.
workerRouter.patch('/employees/:id/archive', requirePermission('workers:archive'), hrController.archive)
workerRouter.patch('/employees/:id/restore', requirePermission('workers:archive'), hrController.restore)
workerRouter.post('/employees/:id/contract-extensions', requirePermission('contracts:extend'), hrController.extendContract)
workerRouter.get('/employees/:id/contract-extensions', requirePermission('contracts:view'), hrController.contractExtensions)
workerRouter.patch('/employees/:id/requirements/:requirementId', requirePermission('workers:manage'), hrController.updateRequirement)

// US-3.5: Trainee / Regular ID template generation. `preview` returns the
// auto-populated payload for the live preview modal; `generate` produces the
// printable PDF and records the event in the audit trail.
workerRouter.get('/employees/:id/id-card', requirePermission('documents:generate'), idCardController.preview)
workerRouter.post('/employees/:id/id-card', requirePermission('documents:generate'), idCardController.generate)

// US-3.6: Certificate of Employment generation.
workerRouter.get('/employees/:id/coe', requirePermission('documents:generate'), coeController.preview)
workerRouter.post('/employees/:id/coe', requirePermission('documents:generate'), coeController.generate)

// US-3.8: Dispatch Slip issuance. Logs the event; the client then prints the 58mm slip.
workerRouter.post('/employees/:id/dispatch-slip', requirePermission('documents:generate'), dispatchSlipController.issue)

// US-3.7: Dispatch Form generation. Logs the event and returns the fields; the client prints the legal-size form.
workerRouter.get('/employees/:id/dispatch-form', requirePermission('documents:generate'), dispatchSlipController.previewForm)
workerRouter.post('/employees/:id/dispatch-form', requirePermission('documents:generate'), dispatchSlipController.issueForm)

export default workerRouter
