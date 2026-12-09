import { Response, NextFunction } from 'express'
import { WorkerService } from '../services/worker.service'
import { writeDispatchSlipAudit } from '../services/dispatch-slip.audit'
import { AuthenticatedRequest } from '../../../shared/utils/http'
import { getRequestIp } from '../../../shared/utils/audit'

export class DispatchSlipController {
  private workerService = new WorkerService()

  /**
   * POST /api/employees/:id/dispatch-slip
   * Record issuance of a Dispatch Slip in the audit trail. The client prints
   * the 58mm slip only after this returns 200, so a printed slip is always logged.
   */
  issue = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const detail = await this.workerService.getDeploymentRecord(employeeId, req.accessToken!)
      if (!detail) {
        throw Object.assign(new Error('Deployment record not found.'), { status: 404 })
      }

      const workerName = [detail.profile?.first_name, detail.profile?.last_name].filter(Boolean).join(' ')
      await writeDispatchSlipAudit({
        accessToken: req.accessToken!,
        actingProfileId: req.hrProfileId!,
        employeeId: detail.employee_id,
        employeeNo: detail.employee_no,
        workerName: workerName || 'Unnamed Worker',
        ipAddress: getRequestIp(req),
      })

      res.status(200).json({ success: true })
    } catch (err) {
      next(err)
    }
  }
}
