import type { NextFunction, Response } from 'express'
import type { AuthenticatedRequest } from '../../../shared/middleware/auth.middleware'
import { getRequestIp } from '../../../shared/utils/audit'
import { sendError, sendSuccess } from '../../../shared/utils/http'
import { avatarService } from '../services/avatar.service'

type PhotoRequest = AuthenticatedRequest & { file?: { buffer: Buffer } }

/**
 * Profile photo of the signed-in user. The profile id always comes from the verified session (`req.userId`),
 * never from the URL or body, so none of these endpoints can touch anyone else's photo.
 */
export class AvatarController {
  constructor(private readonly service = avatarService) {}

  /** GET /api/auth/me/avatar → { url: string | null } (signed URL, a few minutes) */
  get = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { url: await this.service.getUrl(req.userId!) })
    } catch (error) {
      next(error)
    }
  }

  /** PUT /api/auth/me/avatar — multipart field `photo` → { url } */
  put = async (req: PhotoRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        sendError(res, 'Choose a photo to upload.', 400, 'PHOTO_MISSING')
        return
      }
      const url = await this.service.set(req.userId!, req.file.buffer, { ipAddress: getRequestIp(req), accessToken: req.accessToken })
      sendSuccess(res, { url })
    } catch (error) {
      next(error)
    }
  }

  /** DELETE /api/auth/me/avatar → { url: null } */
  remove = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.service.remove(req.userId!, { ipAddress: getRequestIp(req), accessToken: req.accessToken })
      sendSuccess(res, { url: null })
    } catch (error) {
      next(error)
    }
  }
}
