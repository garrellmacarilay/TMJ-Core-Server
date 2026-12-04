import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchApplicationQueue,
  fetchApplicationForReview,
  updateApplicationData,
  decideApplication,
  rejectApplicationDocument,
} from '../api/applicant.api'
import type { ApplicationCorrectionPayload } from '../api/applicant.api'

export const APPLICATION_QUEUE_QUERY_KEY = ['application-review-queue'] as const
export const APPLICATION_REVIEW_QUERY_KEY = ['application-review'] as const

/** Hook to fetch the application review queue (HR Staff). */
export function useApplicationQueue(params: {
  status?: string
  search?: string
  limit?: number
  offset?: number
} = {}) {
  return useQuery({
    queryKey: [...APPLICATION_QUEUE_QUERY_KEY, params],
    queryFn: async () => {
      const result = await fetchApplicationQueue(params)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load applications')
      }
      return result.data
    },
    staleTime: 1 * 60 * 1000,
  })
}

/**
 * Pending-application count for the HR Staff sidebar badge. Sits under the queue key, so approving or
 * rejecting an application refreshes it. Only `count` is used, so a single row is requested.
 */
export function usePendingApplicationCount(enabled: boolean) {
  return useQuery({
    queryKey: [...APPLICATION_QUEUE_QUERY_KEY, 'pending-count'],
    queryFn: async () => {
      const result = await fetchApplicationQueue({ status: 'Pending', limit: 1 })
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load applications')
      }
      return result.data.count
    },
    enabled,
    staleTime: 1 * 60 * 1000,
  })
}

/** Hook to fetch a single application's full record for review. */
export function useApplicationForReview(applicantId: string | null) {
  return useQuery({
    queryKey: [...APPLICATION_REVIEW_QUERY_KEY, applicantId],
    queryFn: async () => {
      if (!applicantId) return null
      const result = await fetchApplicationForReview(applicantId)
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load application details')
      }
      return result.data
    },
    enabled: !!applicantId,
    staleTime: 1 * 60 * 1000,
  })
}

/** Mutation to correct an application's submitted data during review. */
export function useUpdateApplicationData() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ applicantId, payload }: { applicantId: string; payload: ApplicationCorrectionPayload }) =>
      updateApplicationData(applicantId, payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: APPLICATION_QUEUE_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: [...APPLICATION_REVIEW_QUERY_KEY, vars.applicantId] })
    },
  })
}

/** Mutation to approve or reject an application. */
export function useRejectApplicationDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ applicantId, documentId, reason }: { applicantId: string; documentId: string; reason: string }) => {
      const result = await rejectApplicationDocument(applicantId, documentId, reason)
      if (!result.success) throw new Error(result.error || 'Failed to reject document.')
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: [...APPLICATION_REVIEW_QUERY_KEY, vars.applicantId] })
    },
  })
}

export function useDecideApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      applicantId,
      decision,
      remarks,
    }: {
      applicantId: string
      decision: 'Approved' | 'Rejected'
      remarks?: string | null
    }) => decideApplication(applicantId, decision, remarks),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: APPLICATION_QUEUE_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: [...APPLICATION_REVIEW_QUERY_KEY, vars.applicantId] })
    },
  })
}