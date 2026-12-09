import express, { Request, Response } from 'express'
import cors from 'cors'
import compression from 'compression'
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

app.disable('x-powered-by')

// gzip JSON responses; the default filter skips already-compressed types (PDF, xlsx, images).
app.use(compression())

// Liveness probe for Render/Docker. Deliberately does not touch Supabase so a database
// blip does not get the container restarted.
app.get('/healthz', (_req: Request, res: Response) => {
  res.json({ status: 'ok' })
})

// CORS: the browser sends a Bearer token (no cookies), so credentials mode is not needed.
// CORS_ORIGINS is a comma-separated allowlist (e.g. the Vercel URL). In production an unset
// list means no cross-origin browser access; outside production it stays open for local dev.
const corsOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean)
if (process.env.NODE_ENV === 'production' && corsOrigins.length === 0) {
  console.warn('CORS_ORIGINS is not set: cross-origin browser requests will be blocked.')
}
app.use(
  cors(
    corsOrigins.length > 0
      ? { origin: corsOrigins }
      : process.env.NODE_ENV === 'production'
        ? { origin: false }
        : undefined,
  ),
)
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
