import { Request, Response, NextFunction } from 'express'
import { WorkerService } from '../services/worker.service'
import { AuthenticatedRequest, sendSuccess, sendError } from '../../../shared/utils/http'
import { writeAuditLog, getRequestIp } from '../../../shared/utils/audit'
import { requireRole } from '../../../shared/middleware/role.middleware'

export class HrController {
  private workerService = new WorkerService()

  /**
   * GET /api/employees
   * List all deployment records with search + filter support.
   * Requires HR Staff / HR Manager / Owner.
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { search, status, company_id: companyParam, limit, offset } = req.query as Record<string, string>
      const result = await this.workerService.listDeploymentRecords({
        accessToken: req.accessToken!,
        search: search || undefined,
        status: status || undefined,
        company_id: companyParam || undefined,
        limit: limit ? Number(limit) : 50,
        offset: offset ? Number(offset) : 0,
      })
      sendSuccess(res, result)
    } catch (err) {
      next(err)
    }
  }

  /**
   * GET /api/employees/:id
   * Get a single employee's full deployment record with requirement checklist
   * and audit-trail entries.
   */
  get = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const detail = await this.workerService.getDeploymentRecord(employeeId, req.accessToken!)
      if (!detail) {
        sendError(res, 'Deployment record not found.', 404)
        return
      }
      sendSuccess(res, detail)
    } catch (err) {
      next(err)
    }
  }

  /**
   * GET /api/employees/reference
   * Reference data for the create/edit form: companies, positions, requirements.
   */
  reference = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ref = await this.workerService.getDeploymentReference(req.accessToken!)
      sendSuccess(res, ref)
    } catch (err) {
      next(err)
    }
  }

  /**
   * POST /api/employees
   * Create a new deployment record for an employee.
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { employee_no, employment_status, company_id, position, department, contract_start, contract_end } = req.body || {}

      if (!employee_no || !company_id) {
        sendError(res, 'Employee number and client factory are required.', 400)
        return
      }

      const employeeId = await this.workerService.createDeploymentRecord({
        accessToken: req.accessToken!,
        profileId: req.hrProfileId!,
        employeeNo: employee_no,
        employmentStatus: employment_status || 'Trainee',
        companyId: company_id,
        position: position || '',
        department: department || '',
        contractStart: contract_start || null,
        contractEnd: contract_end || null,
      })

      await writeAuditLog({
        profileId: req.hrProfileId!,
        module: 'deployment_records',
        action: 'Create',
        newValues: { employee_id: employeeId, employee_no, employment_status: employment_status || 'Trainee', company_id, position, department, contract_start, contract_end },
        ipAddress: getRequestIp(req),
      })

      sendSuccess(res, { employee_id: employeeId }, 201)
    } catch (err) {
      next(err)
    }
  }

  /**
   * PUT /api/employees/:id
   * Update an employee's deployment record (company, position, contract dates, status).
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const body = req.body || {}

      // Capture old values for the audit log before mutating.
      const oldEmployee = await this.workerService.getDeploymentRecord(employeeId, req.accessToken!)
      const oldValues: Record<string, unknown> | undefined = oldEmployee
        ? {
            employee_no: oldEmployee.employee_no,
            employment_status: oldEmployee.employment_status,
            company_id: oldEmployee.company_id,
            company_name: oldEmployee.company_name,
            position: oldEmployee.position,
            department: oldEmployee.department,
            contract_start: oldEmployee.contract_start,
            contract_end: oldEmployee.contract_end,
            status: oldEmployee.status,
          }
        : undefined

      await this.workerService.updateDeploymentRecord({
        accessToken: req.accessToken!,
        employeeId,
        companyId: body.company_id,
        position: body.position,
        department: body.department,
        contractStart: body.contract_start,
        contractEnd: body.contract_end,
        status: body.status,
        employmentStatus: body.employment_status,
        hiredAt: body.hired_at,
        oldValues,
      })

      await writeAuditLog({
        profileId: req.hrProfileId!,
        module: 'deployment_records',
        action: 'Update',
        oldValues,
        newValues: { employee_id: employeeId, ...body },
        ipAddress: getRequestIp(req),
      })

      sendSuccess(res, { message: 'Deployment record updated successfully.' })
    } catch (err) {
      next(err)
    }
  }

  /**
   * PATCH /api/employees/:id/archive
   * Archive (soft-delete) a deployment record.
   */
  archive = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      await this.workerService.archiveDeploymentRecord({
        accessToken: req.accessToken!,
        employeeId,
        actingProfileId: req.hrProfileId!,
        ipAddress: getRequestIp(req),
      })
      sendSuccess(res, { message: 'Deployment record archived successfully.' })
    } catch (err) {
      next(err)
    }
  }

  /**
   * PATCH /api/employees/:id/requirements/:requirementId
   * Update the compliance status of a single requirement for an employee.
   */
  updateRequirement = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { employeeId, requirementId } = req.params as { employeeId: string; requirementId: string }
      const body = req.body || {}

      const { status, issue_date, expiration_date, remarks, verified_by } = body as {
        status?: string
        issue_date?: string | null
        expiration_date?: string | null
        remarks?: string | null
        verified_by?: string | null
      }

      if (!status) {
        sendError(res, 'Status is required.', 400)
        return
      }

      const validatedStatus = status as 'Pending' | 'Submitted' | 'Verified' | 'Rejected' | 'Expired'

      // Capture the requirement's prior state for the audit trail before mutating.
      const oldRecord = await this.workerService.getDeploymentRecord(employeeId, req.accessToken!)
      const oldRequirement = oldRecord?.requirements?.find((r) => r.id === requirementId)
      const oldValues: Record<string, unknown> | undefined = oldRequirement
        ? {
            status: oldRequirement.status,
            issue_date: oldRequirement.issue_date,
            expiration_date: oldRequirement.expiration_date,
            remarks: oldRequirement.remarks,
          }
        : undefined

      await this.workerService.updateRequirementStatus({
        accessToken: req.accessToken!,
        employeeId,
        requirementId,
        status: validatedStatus,
        issueDate: issue_date,
        expirationDate: expiration_date,
        remarks: remarks,
        verifiedBy: verified_by,
      })

      await writeAuditLog({
        profileId: req.hrProfileId!,
        module: 'deployment_records',
        action: 'Update',
        oldValues,
        newValues: { employee_id: employeeId, requirement_id: requirementId, status, issue_date, expiration_date, remarks, verified_by },
        ipAddress: getRequestIp(req),
      })

      sendSuccess(res, { message: 'Requirement status updated successfully.' })
    } catch (err) {
      next(err)
    }
  }
}

export default HrController