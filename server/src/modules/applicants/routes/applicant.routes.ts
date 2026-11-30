import { Router } from 'express'
import { ApplicantController } from '../controllers/applicant.controller'
import { authenticate } from '../../../shared/utils/http'
import { requirePermission, requireRole } from '../../../shared/middleware/role.middleware'

export const applicantRouter = Router()
const controller = new ApplicantController()

// All routes require an authenticated session.
applicantRouter.use(authenticate)

applicantRouter.get('/me', controller.getProfile)
applicantRouter.get('/me/documents', controller.listDocuments)
// DRAFT (approved to draft 2026-11-30): applicant replaces a rejected document.
applicantRouter.post('/me/documents/:documentId/replace', requirePermission('applications:self'), controller.replaceDocument)

// File upload: the route expects a multipart form with a `file` field.
// Multer should be mounted at the top-level app (see app.ts) under the
// '/api/applicants/upload' path, so here we only mount the body.
applicantRouter.post('/upload', controller.uploadFile)

applicantRouter.post('/submit-application', controller.submitApplication)

// --- US-3.4: HR Staff application review -----------------------------------
// Protected by `requireRole` so only HR Staff can review
// applications; `req.hrProfileId` is set for audit attribution. These routes
// must be registered before '/:id'-style patterns would conflict; the review
// prefix keeps them unambiguous.
applicantRouter.get('/review', requireRole('HR Staff'), controller.listForReview)
applicantRouter.get('/review/:id', requireRole('HR Staff'), controller.getForReview)
applicantRouter.put('/review/:id', requireRole('HR Staff'), controller.updateApplication)
applicantRouter.post('/review/:id/decision', requireRole('HR Staff'), controller.decideApplication)
applicantRouter.post('/review/:id/documents/:documentId/reject', requireRole('HR Staff'), controller.rejectDocument)

export default applicantRouter
