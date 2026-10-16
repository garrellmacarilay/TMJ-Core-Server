export class AppError extends Error {
  constructor(
    message: string,
    public status: number = 400,
    public code?: string
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err
  if (err instanceof Error) {
    const match = err.message.match(/\((\w+)\)/)
    const code = match ? match[1] : undefined
    return new AppError(err.message, 400, code)
  }
  return new AppError('An unexpected error occurred.', 500)
}