import { Router } from 'express'
import { ApplicantController } from '../controllers/applicant.controller'
import { authenticate } from '../../../shared/utils/http'
import { requirePermission } from '../../../shared/middleware/role.middleware'

export const applicantRouter = Router()
const controller = new ApplicantController()

// All routes require an authenticated session.
applicantRouter.use(authenticate)

// TMJ-021 (approved by Gar): applicant self-service is Applicant-only.
applicantRouter.get('/me', requirePermission('applications:self'), controller.getProfile)
applicantRouter.get('/me/documents', requirePermission('applications:self'), controller.listDocuments)
// DRAFT (approved to draft 2026-11-30): applicant replaces a rejected document.
applicantRouter.post('/me/documents/:documentId/replace', requirePermission('applications:self'), controller.replaceDocument)

// File upload: the route expects a multipart form with a `file` field.
// Multer should be mounted at the top-level app (see app.ts) under the
// '/api/applicants/upload' path, so here we only mount the body.
applicantRouter.post('/upload', requirePermission('applications:self'), controller.uploadFile)

applicantRouter.post('/submit-application', requirePermission('applications:self'), controller.submitApplication)

// --- US-3.4: HR Staff application review -----------------------------------
// TMJ-023 (approved by Gar): `applications:review` (HR Staff) also requires an
// Active profile; `req.hrProfileId` is set for audit attribution. These routes
// must be registered before '/:id'-style patterns would conflict; the review
// prefix keeps them unambiguous.
applicantRouter.get('/review', requirePermission('applications:review'), controller.listForReview)
applicantRouter.get('/review/:id', requirePermission('applications:review'), controller.getForReview)
applicantRouter.put('/review/:id', requirePermission('applications:review'), controller.updateApplication)
applicantRouter.post('/review/:id/decision', requirePermission('applications:review'), controller.decideApplication)
applicantRouter.post('/review/:id/documents/:documentId/reject', requirePermission('applications:review'), controller.rejectDocument)

export default applicantRouter
