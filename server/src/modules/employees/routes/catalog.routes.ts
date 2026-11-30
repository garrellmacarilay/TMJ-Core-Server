import { Response, Router } from 'express'
import { authenticate } from '../../../shared/middleware/auth.middleware'
import { requirePermission } from '../../../shared/middleware/role.middleware'
import { asyncHandler, sendError, sendSuccess } from '../../../shared/utils/http'
import { getRequestIp } from '../../../shared/utils/audit'
import { clientCompanySchema, positionSchema } from '../../../shared/utils/zod'
import { CatalogService } from '../services/catalog.service'

/** Mounted at /api/employees/catalog (before the worker router's /employees/:id). */
export const catalogRouter = Router()
const service = new CatalogService()
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

catalogRouter.use(authenticate)
catalogRouter.use(requirePermission('catalog:manage'))

const fail = (res: Response, err: any) => {
  if (err?.status >= 400 && err?.status < 500) { sendError(res, err.message, err.status); return true }
  return false
}

catalogRouter.get('/positions', asyncHandler(async (req, res) => {
  sendSuccess(res, await service.listPositions(req.accessToken!))
}))

for (const [path, table, schema] of [
  ['/companies', 'client_companies', clientCompanySchema],
  ['/positions', 'positions', positionSchema],
] as const) {
  catalogRouter.post(path, asyncHandler(async (req, res) => {
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return sendError(res, parsed.error.issues[0].message, 400)
    try {
      sendSuccess(res, await service.create(req.accessToken!, req.hrProfileId!, table, parsed.data, getRequestIp(req)), 201)
    } catch (err) { if (!fail(res, err)) throw err }
  }))

  catalogRouter.patch(`${path}/:id`, asyncHandler(async (req, res) => {
    const id = req.params.id as string
    if (!UUID_RE.test(id)) return sendError(res, 'Invalid id.', 400)
    const parsed = schema.partial().safeParse(req.body)
    if (!parsed.success) return sendError(res, parsed.error.issues[0].message, 400)
    if (Object.keys(parsed.data).length === 0) return sendError(res, 'Nothing to update.', 400)
    try {
      sendSuccess(res, await service.update(req.accessToken!, req.hrProfileId!, table, id, parsed.data, getRequestIp(req)))
    } catch (err) { if (!fail(res, err)) throw err }
  }))
}
