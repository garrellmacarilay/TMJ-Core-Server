import express, { Request, Response } from 'express'
import cors from 'cors'
import { authRouter } from './modules/auth/routes/auth.routes'
import { applicantRouter } from './modules/applicants/routes/applicant.routes'
import { workerRouter } from './modules/employees/routes/worker.routes'
import { errorMiddleware } from './shared/middleware/error.middleware'
import { marketingRouter } from './modules/marketing/routes/marketing.routes'
import { notificationRouter } from './modules/notifications/routes/notification.routes'
import { catalogRouter } from './modules/employees/routes/catalog.routes'

// Multer has no project-level TypeScript declarations, so keep its small
// CommonJS boundary here while the typed upload shape lives in the applicant
// service.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const multer = require('multer')
const applicantUpload = multer({ storage: multer.memoryStorage() })

export const app = express()

app.use(cors())
app.use(express.json())

// Parse multipart bodies only for the Applicant document-upload endpoint.
app.use('/api/applicants/upload', applicantUpload.single('file'))

// Hello Endpoint
app.get('/api/hello', (_req: Request, res: Response) => {
  res.json({ message: 'Hello from Express!' })
})

// Mount Auth routes under /api
app.use('/api/public', marketingRouter)
app.use('/api', authRouter)

// Client factory / position catalogue (HR Staff). Mounted before workerRouter
// so '/employees/:id' never captures '/employees/catalog/...'.
app.use('/api/employees/catalog', catalogRouter)

// Self-service notifications for every authenticated non-Applicant role.
app.use('/api/notifications', notificationRouter)

// Mount Applicant routes under /api/applicants
app.use('/api/applicants', applicantRouter)

// Mount Worker routes under /api/worker (worker self-service endpoints).
// HR routes inside this router are defined with an '/employees/...' prefix,
// so the second mount belongs at /api. This resolves the client contract
// '/api/employees/...' without duplicating the employees path; authentication
// and per-route requireRole middleware remain unchanged.
app.use('/api/worker', workerRouter)
app.use('/api', workerRouter)

// Global Error Handler (must be registered last)
app.use(errorMiddleware)
