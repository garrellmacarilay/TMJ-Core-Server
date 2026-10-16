import { Router } from 'express'
import { ApplicantController } from '../controllers/applicant.controller'
import { authenticate } from '../../../shared/utils/http'

export const applicantRouter = Router()
const controller = new ApplicantController()

// All routes require an authenticated session.
applicantRouter.use(authenticate)

applicantRouter.get('/me', controller.getProfile)
applicantRouter.get('/me/documents', controller.listDocuments)

// File upload: the route expects a multipart form with a `file` field.
// Multer should be mounted at the top-level app (see app.ts) under the
// '/api/applicants/upload' path, so here we only mount the body.
applicantRouter.post('/upload', controller.uploadFile)

applicantRouter.post('/submit-application', controller.submitApplication)

export default applicantRouter
