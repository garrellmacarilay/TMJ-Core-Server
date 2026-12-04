import type { NextFunction, Request, Response } from 'express'
import { sendError } from '../../../shared/utils/http'
import { AVATAR_MAX_BYTES } from '../../../shared/utils/image'

// Multer has no project-level TypeScript declarations (same boundary as app.ts).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const multer = require('multer')

// In memory, one file, at most AVATAR_MAX_BYTES; the field must be named `photo`.
const parseSinglePhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: AVATAR_MAX_BYTES, files: 1, fields: 0 },
}).single('photo')

/**
 * Parses the multipart body of PUT /auth/me/avatar. Mounted AFTER authentication and the account:self check,
 * so an unauthenticated request never gets a body parsed into memory. Upload problems become the standard
 * `{ success: false, error }` shape instead of a stack trace.
 */
export function avatarUpload(req: Request, res: Response, next: NextFunction): void {
  parseSinglePhoto(req, res, (err: { code?: string } | undefined) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE') return void sendError(res, 'Photos can be at most 2 MB.', 413, 'PHOTO_TOO_LARGE')
    return void sendError(res, 'The photo could not be read. Upload one JPG, PNG or WebP file in the "photo" field.', 400, 'PHOTO_UNREADABLE')
  })
}
