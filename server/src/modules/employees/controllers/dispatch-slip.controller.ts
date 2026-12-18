import { Response, NextFunction } from 'express'
import { WorkerService } from '../services/worker.service'
import { AuthenticatedRequest } from '../../../shared/utils/http'
import { getRequestIp, writeAuditLog } from '../../../shared/utils/audit'

export class DispatchSlipController {
  private workerService = new WorkerService()

  /**
   * POST /api/employees/:id/dispatch-slip
   * Record issuance of a Dispatch Slip in the audit trail and return the slip's
   * fields. The client prints the 58mm slip only after this returns 200, so a
   * printed slip is always logged.
   */
  issue = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const detail = await this.workerService.getDeploymentRecord(employeeId, req.accessToken!)
      if (!detail) {
        throw Object.assign(new Error('Deployment record not found.'), { status: 404 })
      }

      const workerName = [detail.profile?.first_name, detail.profile?.last_name].filter(Boolean).join(' ')
      // TMJ-121: `authenticated` may only SELECT `logs`; the shared writer appends with the
      // service role and, because an accessToken is passed, fails the request if the row can't land.
      await writeAuditLog({
        profileId: req.hrProfileId!,
        module: 'document_generation',
        action: 'Generate',
        newValues: {
          employee_id: detail.employee_id,
          employee_no: detail.employee_no,
          document_type: 'Dispatch Slip',
          worker_name: workerName || 'Unnamed Worker',
        },
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })

      // The slip mirrors TMJ's paper Dispatch Slip: company, address, manager, employee, position.
      res.status(200).json({
        success: true,
        data: {
          company_name: detail.company_name,
          company_address: detail.company_address,
          company_manager: detail.company_manager,
          worker_name: workerName || null,
          position: detail.position,
        },
      })
    } catch (err) {
      next(err)
    }
  }

  /** GET /api/employees/:id/dispatch-form — Dispatch Form fields for the preview step (not logged; printing is). */
  previewForm = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const editing = req.query.edit === 'true' && req.role === 'HR Staff'
      const form = await this.workerService.getDispatchForm(req.params.id as string, req.accessToken!, editing)
      if (!form) throw Object.assign(new Error('Deployment record not found.'), { status: 404 })
      res.set('Cache-Control', 'no-store')
      res.status(200).json({ success: true, data: form })
    } catch (err) {
      next(err)
    }
  }

  /**
   * POST /api/employees/:id/dispatch-form
   * US-3.7: record the Dispatch Form generation in the audit trail, then return
   * its fields. The client prints the legal-size form only after this returns 200.
   */
  issueForm = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const form = await this.workerService.getDispatchForm(employeeId, req.accessToken!)
      if (!form) {
        throw Object.assign(new Error('Deployment record not found.'), { status: 404 })
      }

      await writeAuditLog({
        profileId: req.hrProfileId!,
        module: 'document_generation',
        action: 'Generate',
        newValues: {
          employee_id: employeeId,
          employee_no: form.employee_no,
          document_type: 'Dispatch Form',
          worker_name: form.full_name || 'Unnamed Worker',
        },
        ipAddress: getRequestIp(req),
        accessToken: req.accessToken,
      })

      res.status(200).json({ success: true, data: form })
    } catch (err) {
      next(err)
    }
  }
}
