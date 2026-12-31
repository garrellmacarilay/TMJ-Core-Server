import { z } from 'zod'
import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import { asyncHandler, sendError, sendSuccess } from '../../../shared/utils/http'
import { getRequestIp } from '../../../shared/utils/audit'
import { staffRecordPatch } from '../services/staff-record.schema'
import { FACTORY_DELETED_MESSAGE } from '../services/worker.service'

export const correctStaffRecord = asyncHandler(async (req, res) => {
  if (req.role !== 'HR Staff' || !req.hrProfileId) return sendError(res, 'Staff access required.', 403, 'FORBIDDEN')
  const patch = staffRecordPatch.safeParse(req.body)
  if (!z.uuid().safeParse(req.params.id).success || !patch.success) {
    return sendError(res, 'Check the changed fields, names, dates and government ID formats.', 400, 'VALIDATION_ERROR')
  }
  const { error } = await getSupabaseAdmin().rpc('correct_staff_record', {
    p_employee: req.params.id, p_actor: req.hrProfileId, p_patch: patch.data, p_ip: getRequestIp(req) ?? null,
  })
  if (error) {
    if (error.code === 'P0002') return sendError(res, 'This record changed. Reopen it before editing.', 409, 'RECORD_CHANGED')
    if (error.code === 'TM003') return sendError(res, FACTORY_DELETED_MESSAGE, 409, 'FACTORY_DELETED')
    if (error.code === '42501') return sendError(res, 'Staff access required.', 403, 'FORBIDDEN')
    if (error.code === '23514') return sendError(res, 'Check the date ranges and hire date for regular workers.', 400, 'VALIDATION_ERROR')
    return sendError(res, 'Unable to save this record. Please try again.', 500, 'UPDATE_FAILED')
  }
  sendSuccess(res, { updated: true })
})
