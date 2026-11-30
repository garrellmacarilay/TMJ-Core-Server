import { Router } from 'express'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requirePermission } from '../../../shared/middleware/role.middleware'
import { asyncHandler, sendError, sendSuccess } from '../../../shared/utils/http'
import { isUuid, NotificationService, parseListQuery } from '../services/notification.service'

export const notificationRouter = Router()
const service = new NotificationService()

notificationRouter.use(authenticate)
notificationRouter.use(requirePermission('notifications:self'))

// GET /api/notifications?limit=&offset=&unread=true
notificationRouter.get('/', asyncHandler(async (req, res) => {
  sendSuccess(res, await service.list(req.userId!, req.accessToken!, parseListQuery(req.query)))
}))

// PATCH /api/notifications/read-all (declared before /:id/read)
notificationRouter.patch('/read-all', asyncHandler(async (req, res) => {
  sendSuccess(res, { updated: await service.markAllRead(req.userId!, req.accessToken!) })
}))

// PATCH /api/notifications/:id/read
notificationRouter.patch('/:id/read', asyncHandler(async (req, res) => {
  const id = req.params.id
  if (!isUuid(id)) return sendError(res, 'Invalid notification id.', 400, 'VALIDATION_ERROR')
  if (!(await service.markRead(req.userId!, req.accessToken!, id))) {
    return sendError(res, 'Notification not found.', 404, 'NOT_FOUND')
  }
  sendSuccess(res, { id, is_read: true })
}))
