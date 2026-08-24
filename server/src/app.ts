import express, { Request, Response } from 'express'
import cors from 'cors'
import { authRouter } from './modules/auth/routes/auth.routes'
import { errorMiddleware } from './shared/middleware/error.middleware'

export const app = express()

app.use(cors())
app.use(express.json())

// Hello Endpoint
app.get('/api/hello', (_req: Request, res: Response) => {
  res.json({ message: 'Hello from Express!' })
})

// Mount Auth routes under /api
app.use('/api', authRouter)

// Global Error Handler (must be registered last)
app.use(errorMiddleware)
