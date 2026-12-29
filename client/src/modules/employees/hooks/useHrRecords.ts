import { queryOptions, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchHrRecords,
  fetchHrRecord,
  fetchHrReference,
  createHrRecord,
  updateHrRecord,
  archiveHrRecord,
  restoreHrRecord,
  extendHrContract,
  fetchContractExtensions,
  createClientCompany,
  updateClientCompany,
  manageFactoryDeletion,
  fetchCatalogPositions,
  createPosition,
  updatePosition,
  updateHrRequirement,
  fetchIdCardPreview,
  generateIdCardPdf,
  fetchCoePreview,
  generateCoePdf,
  fetchEmployeeMaster,
  fetchClientMaster,
  fetchComplianceOverview,
  fetchComplianceAlerts,
  fetchAnalyticsDashboard,
} from '../api/hr.api'
import type { ComplianceBadge, EmployeeSortColumn, ClientSortColumn, ComplianceAlert, ClientCompanyInput, FactoryDeletionAction, PositionInput } from '../api/hr.api'

export const HR_RECORDS_QUERY_KEY = ['hr-deployment-records'] as const
export const HR_RECORD_QUERY_KEY = ['hr-deployment-record'] as const
export const HR_REFERENCE_QUERY_KEY = ['hr-deployment-reference'] as const

// ---------------------------------------------------------------------------
// US-4.5: HR Manager Analytics Dashboard
// ---------------------------------------------------------------------------

export const HR_ANALYTICS_QUERY_KEY = ['hr-analytics-dashboard'] as const

/**
 * US-4.5: the analytics dashboard payload (headcount, factories, urgent
 * alerts, drill-downs, churn/retention trend, upcoming renewals, recent
 * history). Everything is derived on read by the server, so the HR mutations
 * below invalidate this key alongside their own query keys — resolving a
 * requirement, archiving a record, or creating one refreshes the analytics
 * automatically.
 */
export function useAnalyticsDashboard() {
  return useQuery({
    queryKey: HR_ANALYTICS_QUERY_KEY,
    queryFn: async () => {
      const result = await fetchAnalyticsDashboard()
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load the analytics dashboard')
      }
      return result.data
    },
    staleTime: 1 * 60 * 1000,
  })
}

// ---------------------------------------------------------------------------
// US-4.2: Automated Enterprise Compliance Monitoring
// ---------------------------------------------------------------------------

export const HR_COMPLIANCE_QUERY_KEY = ['hr-compliance-overview'] as const

/**
 * Enterprise compliance overview (US-4.2) for the HR dashboard. Badges are
 * computed on read by the server, so a requirement-status mutation (which
 * invalidates HR_RECORDS_QUERY_KEY) is mirrored here by invalidating this
 * key too — see useUpdateHrRequirement below.
 */
export function useComplianceOverview(params: {
  search?: string
  status?: string
  company_id?: string
  limit?: number
  offset?: number
} = {}) {
  return useQuery({
    queryKey: [...HR_COMPLIANCE_QUERY_KEY, params],
    queryFn: async () => {
      const result = await fetchComplianceOverview(params)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load the compliance overview')
      }
      return result.data
    },
    staleTime: 1 * 60 * 1000,
  })
}

// ---------------------------------------------------------------------------
// US-4.4: Persistent Compliance Alerts for Management
// ---------------------------------------------------------------------------

export const HR_COMPLIANCE_ALERTS_QUERY_KEY = ['hr-compliance-alerts'] as const

/** localStorage key for the escalation persistence history: a map of
 *  employee_id:requirement_id -> ISO date of the first time the alert was
 *  seen still unresolved. Survives page reloads so a lapse that has been on
 *  the dashboard for days keeps its escalated flag (US-4.4 AC3). */
const ESCALATION_HISTORY_KEY = 'tmj-compliance-alert-history'

/** An alert escalates once it has sat unresolved for at least this long from
 *  its first appearance. 24h keeps the flag meaningful — a lapse re-checked
 *  the same day (window-focus refetch, remount) is not an escalation, while a
 *  lapse that survives into a later working day is. */
const ESCALATION_THRESHOLD_MS = 24 * 60 * 60 * 1000

type EscalationHistory = Record<string, string>

function loadEscalationHistory(): EscalationHistory {
  try {
    const raw = localStorage.getItem(ESCALATION_HISTORY_KEY)
    return raw ? (JSON.parse(raw) as EscalationHistory) : {}
  } catch {
    return {}
  }
}

function saveEscalationHistory(history: EscalationHistory): void {
  try {
    localStorage.setItem(ESCALATION_HISTORY_KEY, JSON.stringify(history))
  } catch {
    // Persistence is best-effort — losing the history only resets the
    // escalated flags, never the alerts themselves.
  }
}

/**
 * Itemized persistent compliance alerts (US-4.4) for the HR dashboard.
 *
 * AC2 (persistent until resolved): alerts are derived on read by the server
 * from `employee_requirements`, so an alert remains active exactly as long as
 * the underlying document is still expiring — a requirement-status change
 * clears it, and the mutation invalidates this key (see
 * useUpdateHrRequirement) so the UI refreshes automatically.
 *
 * AC3 (escalation tracking): each alert key is remembered in localStorage
 * from the first fetch where it was seen unresolved. An alert still present
 * at least ESCALATION_THRESHOLD_MS (24h) after first sight gets
 * `escalated: true` and is counted in `escalated_count`. Keys whose alerts
 * disappear (resolved) are pruned, so re-flagging starts fresh if the same
 * document lapses again.
 *
 * The reconciliation runs inside `queryFn` (once per actual fetch) — `select`
 * is kept pure because TanStack Query replays it on every cache read.
 */
export function useComplianceAlerts(params: {
  search?: string
  status?: string
  company_id?: string
  limit?: number
  offset?: number
} = {}) {
  return useQuery({
    queryKey: [...HR_COMPLIANCE_ALERTS_QUERY_KEY, params],
    queryFn: async () => {
      const result = await fetchComplianceAlerts(params)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load compliance alerts')
      }
      const data = result.data
      // Reconcile the escalation flags against the persisted history. The
      // history survives page reloads, so a lapse that has been sitting on
      // the dashboard keeps its escalated flag across sessions.
      const history = loadEscalationHistory()
      const seen = new Set<string>()
      const alerts: ComplianceAlert[] = data.alerts.map((a) => {
        const key = `${a.employee_id}:${a.requirement_id}`
        seen.add(key)
        const firstSeen = history[key] ?? new Date().toISOString()
        if (!history[key]) history[key] = firstSeen
        // Escalated = the alert has sat unresolved past the escalation
        // threshold since it was first surfaced.
        const ageMs = Date.now() - new Date(firstSeen).getTime()
        return { ...a, escalated: !Number.isNaN(ageMs) && ageMs >= ESCALATION_THRESHOLD_MS }
      })
      // Prune history entries whose alerts resolved — they are no longer
      // active, so re-flagging must start fresh if the document lapses again.
      for (const key of Object.keys(history)) {
        if (!seen.has(key)) delete history[key]
      }
      saveEscalationHistory(history)
      const escalated_count = alerts.filter((a) => a.escalated).length
      return { ...data, alerts, escalated_count }
    },
    staleTime: 1 * 60 * 1000,
  })
}

/** Hook to fetch all deployment records for management.
   *
   *  US-4.3: the query key carries every filter dimension so a filter change
   *  is a distinct cache entry — switching from "All statuses" to "Trainee"
   *  must not reuse the unfiltered rows. */
export function useHrRecords(params: {
  search?: string
  status?: string
  company_id?: string
  compliance?: ComplianceBadge
  archived?: boolean
  limit?: number
  offset?: number
} = {}) {
  return useQuery({
    queryKey: [...HR_RECORDS_QUERY_KEY, params],
    queryFn: async () => {
      const result = await fetchHrRecords(params)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load deployment records')
      }
      return result.data
    },
    staleTime: 1 * 60 * 1000,
  })
}

/** Hook to fetch a single deployment record detail. */
export function useHrRecord(id: string | null) {
  return useQuery({
    queryKey: [...HR_RECORD_QUERY_KEY, id],
    queryFn: async () => {
      if (!id) return null
      const result = await fetchHrRecord(id)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load record details')
      }
      return result.data
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  })
}

/** Hook to fetch reference data (companies, positions, etc.). */
export function useHrReference() {
  return useQuery({
    queryKey: HR_REFERENCE_QUERY_KEY,
    queryFn: async () => {
      const result = await fetchHrReference()
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load reference data')
      }
      return result.data
    },
    staleTime: 10 * 60 * 1000,
  })
}

/** Mutation to create a new deployment record. */
export function useCreateHrRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createHrRecord,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: HR_RECORDS_QUERY_KEY })
      // US-4.5: headcount/factories/trend are derived from the roster —
      // a new worker changes them.
      queryClient.invalidateQueries({ queryKey: HR_ANALYTICS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: HR_CLIENT_MASTER_QUERY_KEY })
    },
  })
}

/** Mutation to update an existing deployment record. */
export function useUpdateHrRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateHrRecord(id, payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: HR_RECORDS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: [...HR_RECORD_QUERY_KEY, vars.id] })
      // US-4.5: contract dates / status feed renewals + churn trend.
      queryClient.invalidateQueries({ queryKey: HR_ANALYTICS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: HR_CLIENT_MASTER_QUERY_KEY })
    },
  })
}

/** Refresh every view an archive/restore/extension can change. */
export function invalidateWorkerViews(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: HR_RECORDS_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: HR_RECORD_QUERY_KEY })
  // US-4.5: these change headcount, churn, and the renewal list.
  queryClient.invalidateQueries({ queryKey: HR_ANALYTICS_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: CONTRACT_EXTENSIONS_QUERY_KEY })
  // Active-worker counts decide whether a factory can be deleted.
  queryClient.invalidateQueries({ queryKey: HR_CLIENT_MASTER_QUERY_KEY })
}

/** Mutation to archive a worker with a required reason. */
export function useArchiveHrRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => archiveHrRecord(id, reason),
    onSuccess: () => invalidateWorkerViews(queryClient),
  })
}

/** Mutation to restore an archived worker. */
export function useRestoreHrRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => restoreHrRecord(id),
    onSuccess: () => invalidateWorkerViews(queryClient),
  })
}

export const CONTRACT_EXTENSIONS_QUERY_KEY = ['hr-contract-extensions'] as const

/** Mutation to extend a worker's current contract. */
export function useExtendHrContract() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, newContractEnd, reason }: { id: string; newContractEnd: string; reason: string }) =>
      extendHrContract(id, newContractEnd, reason),
    onSuccess: () => invalidateWorkerViews(queryClient),
  })
}

/** Contract extension history for one worker (contracts:view). */
export function useContractExtensions(id: string | null) {
  return useQuery({
    queryKey: [...CONTRACT_EXTENSIONS_QUERY_KEY, id],
    queryFn: () => fetchContractExtensions(id!),
    enabled: Boolean(id),
  })
}

/** Mutation to update compliance status of a requirement. */
export function useUpdateHrRequirement() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      employeeId,
      requirementId,
      payload,
    }: {
      employeeId: string
      requirementId: string
      payload: {
        status: string
        issue_date?: string | null
        expiration_date?: string | null
        remarks?: string | null
        verified_by?: string | null
      }
    }) => updateHrRequirement(employeeId, requirementId, payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: HR_RECORDS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: [...HR_RECORD_QUERY_KEY, vars.employeeId] })
      // US-4.2: the badge is derived on read — refetch the overview so the
      // dashboard KPIs and highlighted lapses reflect the new status.
      queryClient.invalidateQueries({ queryKey: HR_COMPLIANCE_QUERY_KEY })
      // US-4.4: alerts are derived on read too — resolving a document drops
      // its alert (and clears its escalation-history entry on next reconcile).
      queryClient.invalidateQueries({ queryKey: HR_COMPLIANCE_ALERTS_QUERY_KEY })
      // US-4.5: urgent alerts are derived on read as well.
      queryClient.invalidateQueries({ queryKey: HR_ANALYTICS_QUERY_KEY })
    },
  })
}

// ---------------------------------------------------------------------------
// US-3.5: Trainee / Regular ID template generation
// ---------------------------------------------------------------------------

export const ID_CARD_PREVIEW_QUERY_KEY = ['hr-id-card'] as const

/** Fetch the auto-populated ID payload that drives the live preview. */
export function useIdCardPreview(employeeId: string | null) {
  return useQuery({
    queryKey: [...ID_CARD_PREVIEW_QUERY_KEY, employeeId],
    queryFn: async () => {
      if (!employeeId) return null
      const result = await fetchIdCardPreview(employeeId)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load ID preview')
      }
      return result.data
    },
    enabled: !!employeeId,
    staleTime: 30 * 1000,
  })
}

/**
 * Generate the ID PDF. The server records the audit-trail and registry entries
 * before responding, so a fulfilled mutation means the generation event is
 * already logged; the record list/detail refetch picks up the audit entries.
 */
export function useGenerateIdCard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (employeeId: string) => generateIdCardPdf(employeeId),
    onSuccess: (_data, employeeId) => {
      // The audit trail shown in the record detail now includes the Generate
      // event — refresh it.
      queryClient.invalidateQueries({ queryKey: [...HR_RECORD_QUERY_KEY, employeeId] })
    },
  })
}

// ---------------------------------------------------------------------------
// US-3.6: Certificate of Employment generation
// ---------------------------------------------------------------------------

export const COE_PREVIEW_QUERY_KEY = ['hr-coe'] as const

/** Fetch the auto-populated COE payload that drives the live preview. */
export function useCoePreview(employeeId: string | null) {
  return useQuery({
    queryKey: [...COE_PREVIEW_QUERY_KEY, employeeId],
    queryFn: async () => {
      if (!employeeId) return null
      const result = await fetchCoePreview(employeeId)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load COE preview')
      }
      return result.data
    },
    enabled: !!employeeId,
    staleTime: 30 * 1000,
  })
}

/**
 * Generate the COE PDF. The server records the audit-trail and registry entries
 * before responding, so a fulfilled mutation means the generation event is
 * already logged; the record list/detail refetch picks up the audit entries.
 */
export function useGenerateCoe() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (employeeId: string) => generateCoePdf(employeeId),
    onSuccess: (_data, employeeId) => {
      // The audit trail shown in the record detail now includes the Generate
      // event — refresh it.
      queryClient.invalidateQueries({ queryKey: [...HR_RECORD_QUERY_KEY, employeeId] })
    },
  })
}

// ---------------------------------------------------------------------------
// US-3.9: Master List Management
// ---------------------------------------------------------------------------

export const HR_EMPLOYEE_MASTER_QUERY_KEY = ['hr-employee-master'] as const
export const HR_CLIENT_MASTER_QUERY_KEY = ['hr-client-master'] as const

/** Employee Master List (US-3.9) with server-side sort/search/filter. */
export function useEmployeeMaster(params: {
  search?: string
  status?: string
  company_id?: string
  sort?: EmployeeSortColumn
  direction?: 'asc' | 'desc'
} = {}) {
  return useQuery({
    queryKey: [...HR_EMPLOYEE_MASTER_QUERY_KEY, params],
    queryFn: async () => {
      const result = await fetchEmployeeMaster(params)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load the employee master list')
      }
      return result.data
    },
    staleTime: 1 * 60 * 1000,
  })
}

interface ClientMasterParams {
  search?: string
  sort?: ClientSortColumn
  direction?: 'asc' | 'desc'
}

function clientMasterQuery(params: ClientMasterParams) {
  return queryOptions({
    queryKey: [...HR_CLIENT_MASTER_QUERY_KEY, params],
    queryFn: async () => {
      const result = await fetchClientMaster(params)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load the client/factory master list')
      }
      return result.data
    },
    staleTime: 1 * 60 * 1000,
  })
}

/** Client/Factory Master List (US-3.9) with worker rollups. */
export function useClientMaster(params: ClientMasterParams = {}) {
  return useQuery(clientMasterQuery(params))
}

/** Factories waiting for the HR Manager's decision (sidebar badge). Reads the unfiltered list the Factories page also uses. */
export function usePendingFactoryDeletionCount(enabled: boolean) {
  return useQuery({
    ...clientMasterQuery({}),
    select: ({ data }) => data.filter((row) => row.deletion_requested_at).length,
    enabled,
  })
}

/** Request, cancel, approve, reject or carry out a factory deletion. */
export function useManageFactoryDeletion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: FactoryDeletionAction; reason?: string }) =>
      manageFactoryDeletion(id, action, reason),
    // Also after an error: a conflict means someone else changed the factory and the list is stale.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: HR_CLIENT_MASTER_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: HR_REFERENCE_QUERY_KEY })
    },
  })
}

export const CATALOG_POSITIONS_QUERY_KEY = ['hr-catalog-positions'] as const

/** All positions, including inactive ones (HR Staff catalogue). */
export function useCatalogPositions(enabled = true) {
  return useQuery({ queryKey: CATALOG_POSITIONS_QUERY_KEY, queryFn: fetchCatalogPositions, enabled })
}

/** Create or update a client factory or position; refreshes every list that shows them. */
export function useSaveCatalogEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (entry:
      | { kind: 'company'; id?: string; values: ClientCompanyInput }
      | { kind: 'position'; id?: string; values: PositionInput & { name?: string } }) => {
      if (entry.kind === 'company') {
        return entry.id ? updateClientCompany(entry.id, entry.values) : createClientCompany(entry.values)
      }
      return entry.id ? updatePosition(entry.id, entry.values) : createPosition({ ...entry.values, name: entry.values.name ?? '' })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: HR_CLIENT_MASTER_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: CATALOG_POSITIONS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: HR_REFERENCE_QUERY_KEY })
    },
  })
}
