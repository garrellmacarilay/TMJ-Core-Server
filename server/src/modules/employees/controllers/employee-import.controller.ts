import type { NextFunction, Response } from 'express'
import type { AuthenticatedRequest } from '../../../shared/middleware/auth.middleware'
import { getRequestIp } from '../../../shared/utils/audit'
import { sendError, sendSuccess } from '../../../shared/utils/http'
import { buildEmployeeTemplate, employeeImportService } from '../services/employee-import'

type UploadRequest = AuthenticatedRequest & { file?: { buffer: Buffer; originalname: string }; body?: { expected_sha256?: unknown } }

/**
 * HR Staff Excel import. The acting profile always comes from the verified session (`req.hrProfileId`, set by
 * requirePermission), never from the request body.
 */
export class EmployeeImportController {
  constructor(private readonly service = employeeImportService) {}

  private run = (commit: boolean) => async (req: UploadRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        sendError(res, 'Choose an .xlsx file to import.', 400, 'IMPORT_MISSING')
        return
      }
      const expected = typeof req.body?.expected_sha256 === 'string' && /^[0-9a-f]{64}$/i.test(req.body.expected_sha256) ? req.body.expected_sha256 : undefined
      if (commit && !expected) {
        sendError(res, 'Preview the file before importing it.', 400, 'IMPORT_NOT_PREVIEWED')
        return
      }
      const outcome = await this.service.run({
        buffer: req.file.buffer,
        filename: req.file.originalname,
        actorId: req.hrProfileId!,
        ipAddress: getRequestIp(req),
        commit,
        expectedSha256: expected,
      })
      sendSuccess(res, outcome)
    } catch (error) {
      next(error)
    }
  }

  /** POST /api/employees/import/preview — checks the file and reports what would change; writes nothing. */
  preview = this.run(false)

  /** POST /api/employees/import/commit — applies a previewed file, all or nothing. */
  commit = this.run(true)

  /** GET /api/employees/import/template — the blank .xlsx template. */
  template = async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const buffer = await buildEmployeeTemplate()
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', 'attachment; filename="tmj-worker-import-template.xlsx"')
      res.setHeader('Cache-Control', 'no-store')
      res.send(buffer)
    } catch (error) {
      next(error)
    }
  }
}
