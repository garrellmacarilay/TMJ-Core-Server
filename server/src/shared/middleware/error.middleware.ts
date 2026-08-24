import { Request, Response, NextFunction } from 'express'

export function errorMiddleware(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const statusCode = err.status || 500
  const message = err.message || 'An unexpected error occurred.'

  console.error(`[Error] ${statusCode} - ${message}`, err)

  res.status(statusCode).json({
    connected: false,
    error: message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  })
}
