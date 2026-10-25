import express, { Request, Response } from 'express'
import cors from 'cors'
import { authRouter } from './modules/auth/routes/auth.routes'
import { applicantRouter } from './modules/applicants/routes/applicant.routes'
import { workerRouter } from './modules/employees/routes/worker.routes'
import { errorMiddleware } from './shared/middleware/error.middleware'
import { marketingRouter } from './modules/marketing/routes/marketing.routes'

export const app = express()

app.use(cors())
app.use(express.json())

// Multer is mounted at the top level so the applicant upload route can
// accept multipart/form-data without a route-scoped parser.
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const multer = require('multer')
  const upload = multer({ storage: multer.memoryStorage() })
  app.use(upload.single('file'))
} catch {
  // Multer is optional — if it is not installed, the upload route will
  // return 400 when called, but the rest of the app still boots.
  console.warn('[app] multer not installed; file upload route will be unavailable.')
}

// Hello Endpoint
app.get('/api/hello', (_req: Request, res: Response) => {
  res.json({ message: 'Hello from Express!' })
})

// Mount Auth routes under /api
app.use('/api/public', marketingRouter)
app.use('/api', authRouter)

// Mount Applicant routes under /api/applicants
app.use('/api/applicants', applicantRouter)

// Mount Worker routes under /api/worker (worker self-service endpoints).
// The same router is also mounted at /api/employees — that's the path the HR
// client (client/src/modules/employees/api/hr.api.ts) calls for the
// deployment-record and ID-generation endpoints. The employee routes are
// defined with an absolute 'employees/...' prefix inside the router, so they
// only ever resolve under this second mount; the worker self-service routes
// ('/dashboard', '/notifications') only resolve under /api/worker.
app.use('/api/worker', workerRouter)
app.use('/api/employees', workerRouter)

// Global Error Handler (must be registered last)
app.use(errorMiddleware)
