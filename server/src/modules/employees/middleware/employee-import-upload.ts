import type { NextFunction, Request, Response } from 'express'
import { sendError } from '../../../shared/utils/http'
import { IMPORT_MAX_BYTES } from '../services/employee-import'

// Multer has no project-level TypeScript declarations (same boundary as app.ts).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const multer = require('multer')

// In memory, one .xlsx file in the field `file`, plus the optional text field `expected_sha256`.
const parseWorkbook = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMPORT_MAX_BYTES, files: 1, fields: 1 },
  fileFilter: (_req: unknown, file: { originalname: string }, cb: (err: Error | null, accept?: boolean) => void) => {
    if (/\.xlsx$/i.test(file.originalname)) return cb(null, true)
    return cb(Object.assign(new Error('not xlsx'), { code: 'IMPORT_NOT_XLSX' }))
  },
}).single('file')

/**
 * Parses the multipart body of the import endpoints. Mounted AFTER authentication and the workers:import
 * check, so an unauthenticated or unauthorised request never gets a body parsed into memory. Problems become
 * the standard `{ success: false, error }` shape.
 */
export function employeeImportUpload(req: Request, res: Response, next: NextFunction): void {
  parseWorkbook(req, res, (err: { code?: string } | undefined) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE') return void sendError(res, 'The file is larger than 5 MB.', 413, 'IMPORT_TOO_LARGE')
    if (err.code === 'IMPORT_NOT_XLSX') return void sendError(res, 'Upload an .xlsx file. Older .xls and CSV files are not supported.', 400, 'IMPORT_NOT_XLSX')
    return void sendError(res, 'The file could not be read. Upload one .xlsx file in the "file" field.', 400, 'IMPORT_UNREADABLE')
  })
}
