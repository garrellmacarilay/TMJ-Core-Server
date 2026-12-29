import { z } from 'zod'
import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import { asyncHandler, sendError, sendSuccess } from '../../../shared/utils/http'
import { getRequestIp } from '../../../shared/utils/audit'
import { factoryDeletionSchema } from '../../../shared/utils/zod'

type FactoryDeletionAction = 'request' | 'cancel' | 'approve' | 'reject' | 'delete'

/** POST /api/employees/master/companies/:id/deletion/<action>  { reason? }
 *  The database function re-checks the actor's permission and writes the audit row itself. */
export const factoryDeletion = (action: FactoryDeletionAction) => asyncHandler(async (req, res) => {
  if (!z.uuid().safeParse(req.params.id).success) return sendError(res, 'Invalid factory id.', 400, 'VALIDATION_ERROR')
  const parsed = factoryDeletionSchema.safeParse(req.body ?? {}) // cancel, approve and reject send no body
  if (!parsed.success) return sendError(res, parsed.error.issues[0].message, 400, 'VALIDATION_ERROR')
  const { reason } = parsed.data
  if ((action === 'request' || action === 'delete') && !reason) {
    return sendError(res, 'A reason is required to delete a factory.', 400, 'VALIDATION_ERROR')
  }
  const { error } = await getSupabaseAdmin().rpc('manage_factory_deletion', {
    p_actor: req.hrProfileId, p_company: req.params.id, p_action: action, p_reason: reason ?? null, p_ip: getRequestIp(req) ?? null,
  })
  if (error) {
    if (error.code === 'TM001') return sendError(res, 'This factory still has active workers. Reassign them or end their deployments first.', 409, 'FACTORY_HAS_WORKERS')
    if (error.code === 'TM002') return sendError(res, 'This deletion request has changed. Reload and try again.', 409, 'REQUEST_CHANGED')
    if (error.code === 'P0002') return sendError(res, 'This factory was not found or is already deleted.', 404, 'NOT_FOUND')
    if (error.code === '42501') return sendError(res, 'You are not allowed to do this.', 403, 'FORBIDDEN')
    if (error.code === '22023') return sendError(res, 'Check the reason and try again.', 400, 'VALIDATION_ERROR')
    return sendError(res, 'Unable to update this factory. Please try again.', 500, 'UPDATE_FAILED')
  }
  sendSuccess(res, { updated: true })
})
