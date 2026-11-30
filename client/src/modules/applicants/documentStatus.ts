import type { MyApplicationDocument } from './api/applicant.api'

export type GroupStatus = 'rejected' | 'verified' | 'uploaded' | 'missing'

/** Summarize one requirement group from the applicant's current, HR-reviewed documents. */
export function summarizeDocumentGroup<T extends Pick<MyApplicationDocument, 'document_name' | 'review_status'>>(
  requirementNames: string[],
  documents: T[],
) {
  const names = new Set(requirementNames)
  const groupDocuments = documents.filter((document) => names.has(document.document_name))
  const rejected = groupDocuments.filter((document) => document.review_status === 'Rejected')
  const status: GroupStatus = rejected.length > 0
    ? 'rejected'
    : groupDocuments.length === 0
      ? 'missing'
      : groupDocuments.every((document) => document.review_status === 'Verified') ? 'verified' : 'uploaded'
  return { status, rejected }
}
