import { Request, Response, NextFunction } from 'express'
import { WorkerService } from '../services/worker.service'
import { AuthenticatedRequest, sendSuccess, sendError } from '../../../shared/utils/http'
import { writeAuditLog, getRequestIp } from '../../../shared/utils/audit'
import { archiveWorkerSchema, contractExtensionSchema } from '../../../shared/utils/zod'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Send expected 4xx service errors in the standard shape; pass the rest on. */
function handleClientError(err: any, res: Response, next: NextFunction) {
  if (err?.status >= 400 && err?.status < 500) return sendError(res, err.message, err.status)
  next(err)
}
import { requireRole } from '../../../shared/middleware/role.middleware'
import type {
  HrEmployeeSortColumn,
  HrClientSortColumn,
  HrSortDirection,
  ComplianceBadge,
} from '../types'

const COMPLIANCE_BADGES: ComplianceBadge[] = ['Compliant', 'Pending', 'At Risk', 'Failed']

/** Validate a compliance filter value so an unknown badge surfaces as a 400
 *  instead of silently matching nothing. */
function parseCompliance(value: unknown): ComplianceBadge | null {
  return typeof value === 'string' && (COMPLIANCE_BADGES as string[]).includes(value)
    ? (value as ComplianceBadge)
    : null
}

const EMPLOYEE_SORT_COLUMNS: HrEmployeeSortColumn[] = [
  'employee_no',
  'full_name',
  'company_name',
  'employment_status',
  'contract_end',
  'created_at',
]

const CLIENT_SORT_COLUMNS: HrClientSortColumn[] = [
  'company_name',
  'active_workers',
  'total_workers',
  'created_at',
]

function parseSort<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === 'string' && (allowed as string[]).includes(value) ? (value as T) : fallback
}

/** Parse the sort direction, rejecting unknown values so client bugs surface
 *  as a 400 instead of silently running the default sort. */
function parseDirection(value: unknown): HrSortDirection | null {
  if (value === undefined || value === '') return 'asc'
  return value === 'asc' || value === 'desc' ? value : null
}

export class HrController {
  private workerService = new WorkerService()

  /**
   * GET /api/employees
   * List all deployment records with search + filter support.
   * Requires HR Staff / HR Manager / Owner.
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { search, status, company_id: companyParam, compliance, archived, limit, offset } = req.query as Record<string, string>
      const parsedCompliance = parseCompliance(compliance)
      if (compliance !== undefined && compliance !== '' && !parsedCompliance) {
        sendError(res, `Invalid compliance filter '${compliance}'. Use one of: ${COMPLIANCE_BADGES.join(', ')}.`, 400)
        return
      }
      const result = await this.workerService.listDeploymentRecords({
        accessToken: req.accessToken!,
        search: search || undefined,
        status: status || undefined,
        company_id: companyParam || undefined,
        compliance: parsedCompliance || undefined,
        archived: archived === 'true',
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
   * GET /api/employees/compliance/overview
   * US-4.2: enterprise-wide compliance monitoring for the HR dashboard.
   *
   * Returns the per-worker compliance rollup (rows, each carrying a derived
   * badge) folded into enterprise totals: compliant / pending / at-risk /
   * failed worker counts, submitted/missing/expired/expiring-soon totals,
   * and an urgent-alerts count. Every badge is computed on read from
   * `employee_requirements` — no stored compliance column is involved (the
   * `compliance_status` trigger design is an open issue).
   */
  complianceOverview = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { search, status, company_id: companyParam, limit, offset } = req.query as Record<string, string>
      const overview = await this.workerService.getComplianceOverview({
        accessToken: req.accessToken!,
        search: search || undefined,
        status: status || undefined,
        company_id: companyParam || undefined,
        limit: limit ? Number(limit) : 1000,
        offset: offset ? Number(offset) : 0,
      })
      sendSuccess(res, overview)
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
   * GET /api/employees/analytics
   * US-4.5: the HR Manager/Admin analytics dashboard — Total Active Headcount,
   * Active Factories, Urgent Alerts counter, department/client drill-downs,
   * churn/retention trend, upcoming renewals (30–60 days), and the
   * recent-history audit feed. Read-only like the other dashboard endpoints —
   * a listing, so no audit row is written.
   */
  analytics = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dashboard = await this.workerService.getAnalyticsDashboard(req.accessToken!, req.role)
      sendSuccess(res, dashboard)
    } catch (err) {
      next(err)
    }
  }

  /**
   * GET /api/employees/contract-renewals
   * Read projection for the Contract Renewals drill-down (contracts:view:
   * Owner, HR Manager, HR Staff).
   *
   * Reuses the approved analytics calculation so the dedicated screen cannot
   * drift from the dashboard's 30–60 day renewal list. The route applies the
   * permission boundary; this handler performs no write or audit mutation.
   */
  contractRenewals = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dashboard = await this.workerService.getAnalyticsDashboard(req.accessToken!)
      sendSuccess(res, dashboard.upcoming_renewals)
    } catch (err) {
      next(err)
    }
  }

  /**
   * GET /api/employees/compliance/alerts
   * US-4.4: persistent compliance alerts for management.
   *
   * Itemizes every document expiring in the critical 14–30 day band. The
   * alerts are derived on read from `employee_requirements` — no stored alert
   * table (the `compliance_status` trigger design is an open issue) — so an
   * alert stays active exactly as long as the underlying document is still
   * expiring, and disappears when the requirement is resolved. The client
   * tracks persistence across refetches to set the `escalated` flag.
   */
  complianceAlerts = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { search, status, company_id: companyParam, limit, offset } = req.query as Record<string, string>
      const result = await this.workerService.getComplianceAlerts({
        accessToken: req.accessToken!,
        search: search || undefined,
        status: status || undefined,
        company_id: companyParam || undefined,
        limit: limit ? Number(limit) : 1000,
        offset: offset ? Number(offset) : 0,
      })
      sendSuccess(res, result)
    } catch (err) {
      next(err)
    }
  }

  /**
   * GET /api/employees/master/employees
   * US-3.9 Employee Master List: every employee with their latest deployment,
   * server-side sorting (allow-listed columns), search, and profile-status
   * filtering. Read-only — a listing, so no audit row is written (consistent
   * with the other list endpoints).
   */
  employeeMasterList = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { search, status, company_id: companyParam, sort, direction, limit, offset } = req.query as Record<string, string>
      const parsedDirection = parseDirection(direction)
      if (!parsedDirection) {
        sendError(res, `Invalid direction '${direction}'. Use 'asc' or 'desc'.`, 400)
        return
      }
      const result = await this.workerService.listEmployeeMaster({
        accessToken: req.accessToken!,
        search: search || undefined,
        status: status || undefined,
        company_id: companyParam || undefined,
        sort: parseSort(sort, EMPLOYEE_SORT_COLUMNS, 'employee_no'),
        direction: parsedDirection,
        limit: limit ? Number(limit) : 1000,
        offset: offset ? Number(offset) : 0,
      })
      sendSuccess(res, result)
    } catch (err) {
      next(err)
    }
  }

  /**
   * GET /api/employees/master/companies
   * US-3.9 Client/Factory Master List: all client companies with active/total
   * deployment rollups, search, and sorting.
   */
  clientMasterList = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { search, sort, direction, limit, offset } = req.query as Record<string, string>
      const parsedDirection = parseDirection(direction)
      if (!parsedDirection) {
        sendError(res, `Invalid direction '${direction}'. Use 'asc' or 'desc'.`, 400)
        return
      }
      const result = await this.workerService.listClientMaster({
        accessToken: req.accessToken!,
        search: search || undefined,
        sort: parseSort(sort, CLIENT_SORT_COLUMNS, 'company_name'),
        direction: parsedDirection,
        limit: limit ? Number(limit) : 1000,
        offset: offset ? Number(offset) : 0,
      })
      sendSuccess(res, result)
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
        accessToken: req.accessToken,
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
        accessToken: req.accessToken,
      })

      sendSuccess(res, { message: 'Deployment record updated successfully.' })
    } catch (err) {
      next(err)
    }
  }

  /**
   * PATCH /api/employees/:id/archive  { reason }
   * Archive a worker (soft, history-preserving). workers:archive.
   */
  archive = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      if (!UUID_RE.test(employeeId)) return sendError(res, 'Invalid worker id.', 400)
      const parsed = archiveWorkerSchema.safeParse(req.body)
      if (!parsed.success) return sendError(res, parsed.error.issues[0].message, 400)
      const result = await this.workerService.archiveDeploymentRecord({
        accessToken: req.accessToken!,
        employeeId,
        actingProfileId: req.hrProfileId!,
        reason: parsed.data.reason,
        ipAddress: getRequestIp(req),
      })
      sendSuccess(res, { message: 'Worker archived.', ...result })
    } catch (err) {
      handleClientError(err, res, next)
    }
  }

  /**
   * PATCH /api/employees/:id/restore
   * Restore an archived worker. workers:archive.
   */
  restore = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      if (!UUID_RE.test(employeeId)) return sendError(res, 'Invalid worker id.', 400)
      await this.workerService.restoreDeploymentRecord({
        accessToken: req.accessToken!,
        employeeId,
        actingProfileId: req.hrProfileId!,
        ipAddress: getRequestIp(req),
      })
      sendSuccess(res, { message: 'Worker restored. Edit the record to assign a new deployment.' })
    } catch (err) {
      handleClientError(err, res, next)
    }
  }

  /**
   * POST /api/employees/:id/contract-extensions  { new_contract_end, reason }
   * Extend the current contract and record its history. contracts:extend.
   */
  extendContract = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      if (!UUID_RE.test(employeeId)) return sendError(res, 'Invalid worker id.', 400)
      const parsed = contractExtensionSchema.safeParse(req.body)
      if (!parsed.success) return sendError(res, parsed.error.issues[0].message, 400)
      const result = await this.workerService.extendContract({
        accessToken: req.accessToken!,
        employeeId,
        actingProfileId: req.hrProfileId!,
        newContractEnd: parsed.data.new_contract_end,
        reason: parsed.data.reason,
        ipAddress: getRequestIp(req),
      })
      sendSuccess(res, result, 201)
    } catch (err) {
      handleClientError(err, res, next)
    }
  }

  /**
   * GET /api/employees/:id/contract-extensions
   * Contract extension history, newest first. contracts:view.
   */
  contractExtensions = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      if (!UUID_RE.test(employeeId)) return sendError(res, 'Invalid worker id.', 400)
      sendSuccess(res, await this.workerService.listContractExtensions(employeeId, req.accessToken!))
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
        accessToken: req.accessToken,
      })

      sendSuccess(res, { message: 'Requirement status updated successfully.' })
    } catch (err) {
      next(err)
    }
  }
}

export default HrController
