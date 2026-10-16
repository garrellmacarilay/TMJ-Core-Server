import { Request, Response, NextFunction } from 'express'
import { ApplicantService } from '../services/applicant.service'
import { submitApplicationSchema } from '../../../shared/utils/zod'
import { AuthenticatedRequest, sendSuccess, sendError } from '../../../shared/utils/http'

export class ApplicantController {
  private applicantService = new ApplicantService()

  /** GET /api/applicants/me
   *  Return the authenticated user's applicant profile (or null if not yet
   *  submitted). */
  getProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId || !req.accessToken) {
        sendError(res, 'Authentication required.', 401)
        return
      }
      const profile = await this.applicantService.getApplicantProfile(req.userId)
      sendSuccess(res, profile ?? null)
    } catch (err) {
      next(err)
    }
  }

  /** POST /api/applicants/upload
   *  Register a file in file_assets and return the asset id + signed URL.
   *  The client uploads the raw bytes directly to the B2-backed bucket; this
   *  endpoint only persists metadata. */
  uploadFile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        sendError(res, 'Authentication required.', 401)
        return
      }
      // Multer or a raw body parser must be configured to populate req.file.
      const file = (req as any).file as File | undefined
      if (!file) {
        sendError(res, 'No file provided.', 400)
        return
      }
      const documentName = req.body?.document_name ?? file.name
      const result = await this.applicantService.registerUpload({
        userId: req.userId,
        file,
        documentName,
      })
      sendSuccess(res, result, 201)
    } catch (err) {
      next(err)
    }
  }

  /** POST /api/applicants/submit-application
   *  Validate the payload, then run the atomic `submit_application` RPC
   *  under the caller's token so RLS is enforced. */
  submitApplication = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId || !req.accessToken) {
        sendError(res, 'Authentication required.', 401)
        return
      }

      const parsed = submitApplicationSchema.safeParse(req.body)
      if (!parsed.success) {
        const errors = parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ')
        sendError(res, 'Validation failed.', 400, errors)
        return
      }

      const result = await this.applicantService.submitApplication(
        req.userId,
        req.accessToken,
        parsed.data
      )

      sendSuccess(res, result, result.success ? 200 : 400)
    } catch (err: any) {
      if (err?.message?.includes('already submitted')) {
        sendError(res, 'You have already submitted an application.', 409)
        return
      }
      if (err?.message?.includes('PGRST') || err?.message?.includes('RLS')) {
        sendError(res, 'You are not authorized to perform this action.', 403)
        return
      }
      next(err)
    }
  }

  /** GET /api/applicants/:id/documents
   *  List the logged-in applicant's uploaded documents (HR override). */
  listDocuments = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        sendError(res, 'Authentication required.', 401)
        return
      }
      const documents = await this.applicantService.listDocuments(req.userId)
      sendSuccess(res, documents)
    } catch (err) {
      next(err)
    }
  }
}

export type { ApplicantController as default }
