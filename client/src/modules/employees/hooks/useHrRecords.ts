import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchHrRecords,
  fetchHrRecord,
  fetchHrReference,
  createHrRecord,
  updateHrRecord,
  archiveHrRecord,
  updateHrRequirement,
  fetchIdCardPreview,
  generateIdCardPdf,
} from '../api/hr.api'

export const HR_RECORDS_QUERY_KEY = ['hr-deployment-records'] as const
export const HR_RECORD_QUERY_KEY = ['hr-deployment-record'] as const
export const HR_REFERENCE_QUERY_KEY = ['hr-deployment-reference'] as const

/** Hook to fetch all deployment records for management. */
export function useHrRecords(params: {
  search?: string
  status?: string
  company_id?: string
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
    },
  })
}

/** Mutation to archive a deployment record. */
export function useArchiveHrRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: archiveHrRecord,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: HR_RECORDS_QUERY_KEY })
    },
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
