import { Request, Response, NextFunction } from 'express'
import { ApplicantService, ApplicantUploadFile } from '../services/applicant.service'
import { PERSON_NAME_MESSAGE } from '../../../shared/utils/validation'
import {
  submitApplicationSchema,
  updateApplicationSchema,
  applicationDecisionSchema,
  documentRejectionSchema,
} from '../../../shared/utils/zod'
import { AuthenticatedRequest, sendSuccess, sendError } from '../../../shared/utils/http'
import { getRequestIp } from '../../../shared/utils/audit'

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
      const profile = await this.applicantService.getApplicantProfile(req.userId, req.accessToken)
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
      if (!req.userId || !req.accessToken) {
        sendError(res, 'Authentication required.', 401)
        return
      }
      // Multer or a raw body parser must be configured to populate req.file.
      const file = (req as AuthenticatedRequest & { file?: ApplicantUploadFile }).file
      if (!file) {
        sendError(res, 'No file provided.', 400)
        return
      }
      const documentName = req.body?.document_name ?? file.originalname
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
        const badName = parsed.error.issues.some((e) => e.message === PERSON_NAME_MESSAGE)
        sendError(res, badName ? `${PERSON_NAME_MESSAGE} Please ask TMJ to correct the name on your account, then submit again.` : 'Validation failed.', 400, errors)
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

  /** GET /api/applicants/me/documents
   *  The logged-in applicant's current documents with their review status. */
  listDocuments = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId || !req.accessToken) {
        sendError(res, 'Authentication required.', 401)
        return
      }
      const documents = await this.applicantService.listDocuments(req.userId, req.accessToken)
      sendSuccess(res, documents)
    } catch (err) {
      next(err)
    }
  }

  // --- US-3.4: HR Staff application review ---------------------------------
  // These handlers expect the `requirePermission('applications:review')`
  // middleware ahead of them (mounted in applicant.routes.ts);
  // `req.hrProfileId` is the acting HR user for audit attribution.

  /** GET /api/applicants/review?status=&search=
   *  List applications in the HR review queue. */
  listForReview = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { status, search, limit, offset } = req.query as Record<string, string>
      const result = await this.applicantService.listApplications({
        accessToken: req.accessToken!,
        status: status || undefined,
        search: search || undefined,
        limit: limit ? Number(limit) : 50,
        offset: offset ? Number(offset) : 0,
      })
      sendSuccess(res, result)
    } catch (err) {
      next(err)
    }
  }

  /** GET /api/applicants/review/:id
   *  Full application record for the review view (data + documents +
   *  signed document preview URLs). */
  getForReview = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const applicantId = req.params.id as string
      const detail = await this.applicantService.getApplicationForReview(applicantId, req.accessToken!)
      if (!detail) {
        sendError(res, 'Application not found.', 404)
        return
      }
      sendSuccess(res, detail)
    } catch (err) {
      next(err)
    }
  }

  /** PUT /api/applicants/review/:id
   *  Correct an application's submitted data during review. Audited with
   *  before/after values. */
  updateApplication = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const applicantId = req.params.id as string
      const parsed = updateApplicationSchema.safeParse(req.body)
      if (!parsed.success) {
        const errors = parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ')
        const badName = parsed.error.issues.some((e) => e.message === PERSON_NAME_MESSAGE)
        sendError(res, badName ? PERSON_NAME_MESSAGE : 'Validation failed.', 400, errors)
        return
      }
      if (Object.keys(parsed.data).length === 0) {
        sendError(res, 'No correction data provided.', 400)
        return
      }

      await this.applicantService.updateApplicationData({
        accessToken: req.accessToken!,
        applicantId,
        actingProfileId: req.hrProfileId!,
        ipAddress: getRequestIp(req),
        profile: parsed.data.profile,
        personalInformation: parsed.data.personal_information as Record<string, unknown> | undefined,
        legalInformation: parsed.data.legal_information as Record<string, unknown> | undefined,
        educationalBackground: parsed.data.educational_background as Array<Record<string, unknown>> | undefined,
        employmentHistory: parsed.data.employment_history as Array<Record<string, unknown>> | undefined,
      })

      sendSuccess(res, { message: 'Application data corrected.' })
    } catch (err) {
      next(err)
    }
  }

  /** POST /api/applicants/review/:id/decision
   *  Approve or reject the application. Audited; the applicant receives an
   *  in-dashboard notification with the outcome. */
  decideApplication = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const applicantId = req.params.id as string
      const parsed = applicationDecisionSchema.safeParse(req.body)
      if (!parsed.success) {
        const errors = parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ')
        sendError(res, 'Validation failed.', 400, errors)
        return
      }

      const result = await this.applicantService.decideApplication({
        accessToken: req.accessToken!,
        applicantId,
        actingProfileId: req.hrProfileId!,
        ipAddress: getRequestIp(req),
        decision: parsed.data.decision,
        remarks: parsed.data.remarks ?? null,
      })

      sendSuccess(res, result)
    } catch (err: any) {
      if (err?.message?.includes('already')) {
        sendError(res, err.message, 409)
        return
      }
      next(err)
    }
  }

  /** POST /api/applicants/me/documents/:documentId/replace  { file_asset_id }
   *  DRAFT: replace the applicant's own current Rejected document. */
  replaceDocument = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      const documentId = req.params.documentId as string
      const fileAssetId = req.body?.file_asset_id
      if (!uuid.test(documentId) || typeof fileAssetId !== 'string' || !uuid.test(fileAssetId)) {
        sendError(res, 'Invalid document or file id.', 400)
        return
      }
      const result = await this.applicantService.replaceRejectedDocument({
        userId: req.userId!,
        accessToken: req.accessToken!,
        documentId,
        fileAssetId,
      })
      sendSuccess(res, result, 201)
    } catch (err: any) {
      if (err?.status >= 400 && err?.status < 500) {
        sendError(res, err.message, err.status)
        return
      }
      next(err)
    }
  }

  /** POST /api/applicants/review/:id/documents/:documentId/reject
   *  Reject one current document with a required reason. Audited. */
  rejectDocument = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = documentRejectionSchema.safeParse(req.body)
      if (!parsed.success) {
        sendError(res, 'Validation failed.', 400, parsed.error.issues.map((e) => e.message).join('; '))
        return
      }
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      const applicantId = req.params.id as string
      const documentId = req.params.documentId as string
      if (!uuid.test(applicantId) || !uuid.test(documentId)) {
        sendError(res, 'Invalid application or document id.', 400)
        return
      }

      const result = await this.applicantService.rejectDocument({
        accessToken: req.accessToken!,
        applicantId,
        documentId,
        actingProfileId: req.hrProfileId!,
        ipAddress: getRequestIp(req),
        reason: parsed.data.reason,
      })
      sendSuccess(res, result)
    } catch (err: any) {
      if (err?.status === 404 || err?.status === 409) {
        sendError(res, err.message, err.status)
        return
      }
      next(err)
    }
  }
}

export type { ApplicantController as default }
