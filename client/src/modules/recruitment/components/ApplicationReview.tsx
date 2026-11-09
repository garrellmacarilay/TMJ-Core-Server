import { useState, useEffect } from 'react'
import type { User } from '@supabase/supabase-js'
import ProfileMenu from '@/shared/components/ProfileMenu'
import {
  useApplicationQueue,
  useApplicationForReview,
  useUpdateApplicationData,
  useDecideApplication,
} from '@/modules/applicants/hooks/useApplicationReview'
import {
  EDUCATION_LEVELS,
} from '@/modules/applicants/api/applicant.api'
import type { EducationLevel } from '@/modules/applicants/types'
import type {
  ApplicationReviewListItem,
  ApplicationReviewDetail,
  ApplicationCorrectionPayload,
} from '@/modules/applicants/api/applicant.api'
import Modal from '@/shared/components/Modal'
import AlertBanner from '@/shared/components/AlertBanner'
import { useRole } from '@/modules/auth/hooks/useRole'
import { ADMIN_NAVIGATION } from '@/shared/navigation/adminNavigation'
import {
  SYNTHETIC_APPLICATION,
  SYNTHETIC_APPLICATION_DETAIL,
  SYNTHETIC_APPLICATION_ID,
} from '@/modules/recruitment/data/syntheticApplicant'

const applicantsAssets = '/images/applicants-6583/'
const applicantReviewAssets = '/images/applicant-review-6636/'
const staffAssets = '/images/staff/'
const ownerAssets = '/images/owner/'
const applicantAvatars = [
  `${applicantsAssets}applicant-michael.png`,
  `${applicantsAssets}applicant-grace.png`,
  `${applicantsAssets}applicant-daniel.png`,
  `${applicantsAssets}applicant-jasmine.png`,
]

type ViewState = 'queue' | 'review'

interface ApplicationReviewProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

export default function ApplicationReview({ user, onLogout, onNavigate }: ApplicationReviewProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [viewState, setViewState] = useState<ViewState>('queue')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [decisionModal, setDecisionModal] = useState<'Approved' | 'Rejected' | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [decisionError, setDecisionError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDocumentsModal, setShowDocumentsModal] = useState(false)
  const [previewDocument, setPreviewDocument] = useState<ApplicationReviewDetail['documents'][number] | null>(null)
  const [rejectDocument, setRejectDocument] = useState<ApplicationReviewDetail['documents'][number] | null>(null)
  const [documentRejectionReason, setDocumentRejectionReason] = useState('')
  const [documentRejectionError, setDocumentRejectionError] = useState<string | null>(null)

  const displayName = user.user_metadata?.full_name || 'HR Staff'
  const { data: userRole } = useRole(user.id)
  const selectedIsSynthetic = selectedId === SYNTHETIC_APPLICATION_ID

  const {
    data: queueData,
    isLoading: queueLoading,
    isError: queueError,
    refetch: refetchQueue,
  } = useApplicationQueue({
    status: 'Pending',
    limit: 50,
  })
  const {
    data: detailData,
    isLoading: detailLoading,
    isError: detailError,
    refetch: refetchDetail,
  } = useApplicationForReview(viewState === 'review' && !selectedIsSynthetic ? selectedId : null)
  const detail = selectedIsSynthetic ? SYNTHETIC_APPLICATION_DETAIL : detailData ?? null

  const updateMutation = useUpdateApplicationData()
  const decideMutation = useDecideApplication()

  const usingSyntheticApplicant = queueError && userRole === 'HR Staff'
  const applications = usingSyntheticApplicant ? [SYNTHETIC_APPLICATION] : queueData?.data ?? []
  const totalCount = usingSyntheticApplicant ? 1 : queueData?.count ?? 0
  const selectedApplication = applications.find((application) => application.id === selectedId)
  const selectedApplicantName = detail
    ? `${detail.profile.first_name} ${detail.profile.last_name}`
    : selectedApplication
      ? `${selectedApplication.profile.first_name} ${selectedApplication.profile.last_name}`
      : 'This applicant'

  const otherRequirementPattern = /(medical|drug|birth)/i
  const reviewDocumentGroups = detail
    ? [
        { label: 'Personal Information', documents: detail.documents.filter((document) => document.category === 'Identity' && !otherRequirementPattern.test(document.document_name)) },
        { label: 'Educational Requirements', documents: detail.documents.filter((document) => document.category === 'Education' && !otherRequirementPattern.test(document.document_name)) },
        { label: 'Government Requirements', documents: detail.documents.filter((document) => document.category === 'Government' && !otherRequirementPattern.test(document.document_name)) },
        { label: 'Legal Requirements', documents: detail.documents.filter((document) => document.category === 'Clearance' && !otherRequirementPattern.test(document.document_name)) },
        { label: 'Other Requirements', documents: detail.documents.filter((document) => otherRequirementPattern.test(document.document_name)) },
      ]
    : []
  const personalInformation = detail?.personal_information
  const primaryEducation = detail?.educational_background.find((education) => education.level === 'College') ?? detail?.educational_background[0]
  const applicantEmail = detail ? (detail.profile as { email?: string | null }).email : null
  const profileDetailSections = detail
    ? [
        {
          label: 'Personal Details',
          rows: [
            [['Full Name', `${detail.profile.first_name} ${detail.profile.middle_name ?? ''} ${detail.profile.last_name}`.replace(/\s+/g, ' ').trim()], ['Date of Birth', personalInformation?.birth_date ? new Date(personalInformation.birth_date).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).replaceAll('/', ' / ') : null]],
            [['Contact Number', personalInformation?.contact_number], ['Civil Status', personalInformation?.civil_status]],
            [['Email Address', applicantEmail], ['Place of Birth', personalInformation?.birth_place]],
            [['Gender', personalInformation?.gender], ['Nationality', personalInformation?.citizenship]],
            [['Religion', personalInformation?.religion], ['Blood Type', null]],
            [['Height', personalInformation?.height ? `${personalInformation.height} cm` : null], ['Weight', personalInformation?.weight ? `${personalInformation.weight} kg` : null]],
            [['Home Address', personalInformation?.address], ['Languages Spoken', personalInformation?.language]],
          ],
        },
        {
          label: 'Family Background',
          rows: [
            [["Father's Name", personalInformation?.father_name], ["Mother's Name", personalInformation?.mother_name]],
            [["Father's Occupation", personalInformation?.father_occupation], ["Mother's Occupation", personalInformation?.mother_occupation]],
            [["Spouse's Name", personalInformation?.spouse_name], ['Number of Children', personalInformation ? String(personalInformation.number_of_children ?? 0) : null]],
          ],
        },
        {
          label: 'Education History',
          rows: [
            [['College', primaryEducation?.school], ['Course / Degree', primaryEducation?.course]],
            [['Year Graduated', primaryEducation?.to_year ? String(primaryEducation.to_year) : null], ['Did You Graduate', primaryEducation ? (primaryEducation.graduated ? 'Yes' : 'No') : null]],
          ],
        },
        {
          label: 'Emergency Contact',
          rows: [
            [['Contact Person', personalInformation?.emergency_contact], ['Relationship', personalInformation?.emergency_contact_relationship]],
            [['Contact Number', personalInformation?.emergency_contact_number], ['Address', personalInformation?.emergency_contact_address]],
          ],
        },
      ]
    : []

  const openReview = (application: ApplicationReviewListItem) => {
    setSelectedId(application.id)
    setViewState('review')
    setSuccessMsg(null)
  }

  const handleDecision = async () => {
    if (!selectedId || !decisionModal) return
    if (selectedIsSynthetic) {
      setDecisionError('Demo applicants cannot be approved or rejected.')
      return
    }
    if (decisionModal === 'Rejected' && !rejectReason.trim()) {
      setDecisionError('A reason is required when rejecting an application.')
      return
    }
    setDecisionError(null)
    try {
      const result = await decideMutation.mutateAsync({
        applicantId: selectedId,
        decision: decisionModal,
        remarks: decisionModal === 'Rejected' ? rejectReason.trim() : undefined,
      })
      if (result.error) {
        setDecisionError(result.error)
        return
      }
      setDecisionModal(null)
      setRejectReason('')
      setSuccessMsg(
        decisionModal === 'Approved'
          ? 'Application approved. The applicant has been notified.'
          : 'Application rejected. The applicant has been notified.'
      )
    } catch (e: any) {
      setDecisionError(e.message || 'An unexpected error occurred')
    }
  }

  const sidebarItems = userRole === 'HR Staff'
    ? [
        ['Dashboard', 'Dashboard', `${applicantsAssets}dashboard.svg`],
        ['Records', 'Deployment Records', `${applicantsAssets}records.svg`],
        ['Applicants', 'Application Review', `${applicantsAssets}applicants.svg`],
      ]
    : userRole === 'HR Manager'
      ? ADMIN_NAVIGATION.map(([label, icon]) => [label, label, icon])
      : [
          ['Dashboard', 'Dashboard', `${staffAssets}dashboard.svg`],
          ['Application Review', 'Application Review', `${staffAssets}application-review.svg`],
          ['Deployment Records', 'Deployment Records', `${staffAssets}deployment.svg`],
          ['User Accounts', 'User Accounts', `${staffAssets}master-lists.svg`],
          ['Reports', 'Reports', `${ownerAssets}639e1.svg`],
        ]

  const sidebarNav = (
    <aside id="application-sidebar" className={`${collapsed ? 'w-16 md:w-20' : 'w-16 md:w-[240px]'} sticky top-0 z-10 flex h-dvh shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-2 py-6 transition-[width] duration-200 md:px-4`}>
      <div className="flex h-12 w-full shrink-0 items-center gap-2.5 overflow-hidden pb-3 pl-1 md:pl-3">
        <img src={`${applicantsAssets}logo.png`} width="36" height="36" alt="TMJ Manpower" className="shrink-0 object-contain" />
        {!collapsed && <span className="hidden whitespace-nowrap text-sm font-medium md:block">TMJ Manpower</span>}
      </div>
      <nav className="flex min-h-0 flex-col gap-1 overflow-y-auto" aria-label={userRole === 'HR Manager' ? 'Admin navigation' : 'Staff navigation'}>
        {sidebarItems.map(([label, target, icon]) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-current={target === 'Application Review' ? 'page' : undefined}
            onClick={() => onNavigate(target)}
            className={`flex h-11 w-full shrink-0 items-center gap-3 overflow-hidden rounded-lg p-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700] ${target === 'Application Review' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
          >
            <span className="flex size-5 shrink-0 items-center justify-center"><img src={icon} alt="" className="max-h-[22px] max-w-[22px] shrink-0 object-contain" /></span>
            {!collapsed && <span className="hidden min-w-0 flex-1 whitespace-nowrap md:block">{label}</span>}
            {!collapsed && label === 'Applicants' && (
              <span
                aria-label={queueLoading ? 'Loading pending applications' : usingSyntheticApplicant ? '1 demo pending application' : queueError ? 'Application count unavailable' : `${totalCount} pending applications`}
                className="hidden min-w-[20px] items-center justify-center rounded-[10px] bg-[#e7000b] px-[7px] py-0.5 text-[11px] font-medium text-white md:flex"
              >
                {queueLoading ? '…' : usingSyntheticApplicant ? 1 : queueError ? '!' : totalCount}
              </span>
            )}
          </button>
        ))}
      </nav>
      <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="mt-auto flex h-[52px] w-full shrink-0 items-center gap-2.5 overflow-hidden px-1 py-2.5 text-left hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700] md:px-3">
        <img src={`${applicantsAssets}profile.png`} alt="" width="32" height="32" className="shrink-0 rounded-full object-contain" />
        {!collapsed && (
          <span className="hidden min-w-0 flex-col whitespace-nowrap md:flex">
            <strong className="truncate text-[13px] font-medium">{displayName}</strong>
            <span className="text-[11px] text-[#525252]">{userRole || 'HR Staff'}</span>
          </span>
        )}
      </ProfileMenu>
      <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="application-sidebar" className="absolute -right-[22px] top-8 hidden size-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700] md:flex">
        <img src={`${applicantsAssets}collapse.svg`} alt="" width="14" height="14" className={`transition-transform ${collapsed ? 'rotate-180' : ''}`} />
      </button>
    </aside>
  )

  const decisionDescription = decisionModal === 'Approved'
    ? `${selectedApplicantName} will be notified and their approved application will move forward.`
    : `${selectedApplicantName} will be notified that their application was not accepted. This cannot be undone.`

  const decisionDialog = (
    <Modal
      open={decisionModal !== null}
      onClose={() => { setDecisionModal(null); setDecisionError(null) }}
      title={decisionModal === 'Approved' ? 'Approve Applicants' : 'Reject Applicants'}
      description={decisionDescription}
      className="max-w-[420px] rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [animation-duration:200ms] [&>div>h2]:sr-only [&>div>p]:sr-only"
    >
      <div className="-mx-6 -mb-6 -mt-10 flex flex-col items-center gap-[10px] px-8 pb-7 pt-8 text-[#0d0d0d]">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
          <img
            src={`${applicantsAssets}${decisionModal === 'Approved' ? 'approve-modal.svg' : 'reject-modal.svg'}`}
            alt=""
            width="26"
            height="26"
          />
        </span>
        <h2 className="min-h-7 text-center text-xl font-medium leading-7">
          {decisionModal === 'Approved' ? 'Approve Applicants' : 'Reject Applicants'}
        </h2>
        <p className="flex min-h-[60px] w-full max-w-[356px] items-start justify-center text-center text-sm leading-[21px] text-[#525252]">
          {decisionDescription}
        </p>
        {decisionError && <div role="alert" className="w-full rounded-lg bg-red-50 px-3 py-2 text-xs text-[#b91c1c]">{decisionError}</div>}
        {decisionModal === 'Rejected' && (
          <label className="flex w-full flex-col gap-1.5 text-xs font-medium text-[#525252]">
            Reason for rejection <span className="sr-only">required</span>
            <textarea
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              rows={3}
              required
              placeholder="Explain why the application was not accepted"
              className="resize-y rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm font-normal text-[#0d0d0d] outline-none focus:border-[#e7000b] focus:ring-2 focus:ring-[#e7000b]/20"
            />
          </label>
        )}
        <div className="flex h-12 w-full gap-3">
          <button
            type="button"
            onClick={() => { setDecisionModal(null); setDecisionError(null) }}
            className="flex h-12 w-[140px] items-center justify-center rounded-[10px] px-[5px] text-base font-medium hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDecision}
            disabled={decideMutation.isPending}
            className={`h-12 min-w-0 flex-1 rounded-[10px] text-base font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 ${decisionModal === 'Approved' ? 'bg-[#17a34a] hover:bg-[#13863d] focus-visible:outline-[#13863d]' : 'bg-[#e7000b] hover:bg-[#c9000a] focus-visible:outline-[#c9000a]'}`}
          >
            {decideMutation.isPending ? 'Saving…' : decisionModal === 'Approved' ? 'Approve' : 'Reject'}
          </button>
        </div>
      </div>
    </Modal>
  )

  if (viewState === 'review' && selectedId) {
    return (
      <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]">
        {sidebarNav}
        <main className="flex min-w-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto px-4 pb-8 pt-8 sm:px-8 md:pt-10 lg:px-10">
          {successMsg && <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}
          {selectedIsSynthetic && <AlertBanner variant="warning" message="Demo data: Michael Torres is shown because live applications are unavailable. Review actions are disabled." />}
          {detailError && !selectedIsSynthetic && <AlertBanner variant="error" message="Failed to load application details." onDismiss={() => setViewState('queue')} />}

          {(!selectedIsSynthetic && detailLoading) || !detail ? (
            <div role="status" className="flex h-64 items-center justify-center">
              <span className="size-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
              <span className="sr-only">Loading applicant review</span>
            </div>
          ) : (
            <>
              <header className="flex shrink-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => setViewState('queue')} aria-label="Back to applications" className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#e2e8f0] bg-white hover:bg-[#f9f9f9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">
                    <img src={`${applicantReviewAssets}back.svg`} alt="" className="size-[18px]" />
                  </button>
                  <h1 className="text-[26px] font-medium leading-normal">{detail.profile.first_name} {detail.profile.last_name}</h1>
                  <span className="flex h-[37px] items-center gap-[7px] rounded-[20px] border border-[#e2e8f0] bg-white px-[14px] text-sm font-medium text-[#6b6b70]">
                    {detail.status === 'Pending' && <img src={`${applicantReviewAssets}pending.svg`} alt="" className="size-4" />}
                    {detail.status}
                  </span>
                </div>
                <p className="text-sm text-[#525252]">Submitted {new Date(detail.date_applied).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
              </header>

              <section aria-labelledby="documents-uploaded-heading" className="flex w-full flex-col gap-3 rounded-[10px] border border-[#e2e8f0] bg-white p-4 sm:p-6">
                <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
                  <h2 id="documents-uploaded-heading" className="text-xl font-medium">Documents Uploaded</h2>
                  <button type="button" onClick={() => setShowDocumentsModal(true)} aria-haspopup="dialog" className="flex h-10 w-[170px] items-center justify-center rounded-[10px] bg-[#f54a00] px-3 text-[13px] font-medium text-white hover:bg-[#d94100] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">View All Documents</button>
                </div>
                <div className="flex flex-col">
                  {reviewDocumentGroups.map((group) => (
                    <div key={group.label} className="flex min-h-[41px] flex-col justify-between gap-2 py-1 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <h3 className="text-sm">{group.label}</h3>
                        <p className="mt-[3px] break-words text-xs text-[#525252]">{group.documents.length > 0 ? group.documents.map((document) => document.original_filename).join(', ') : 'No documents uploaded'}</p>
                      </div>
                      <span className={`flex h-9 shrink-0 items-center gap-[7px] self-start rounded-[20px] border border-[#e2e8f0] bg-white px-[14px] text-sm font-medium sm:self-auto ${group.documents.length > 0 ? 'text-[#0f66c7]' : 'text-[#737373]'}`}>
                        {group.documents.length > 0 && <img src={`${applicantReviewAssets}uploaded.svg`} alt="" className="size-4" />}
                        {group.documents.length > 0 ? 'Uploaded' : 'Not uploaded'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section aria-labelledby="profile-details-heading" className="flex w-full flex-col gap-5 rounded-[10px] border border-[#e2e8f0] bg-white p-4 sm:p-6">
                <h2 id="profile-details-heading" className="text-xl font-medium">Profile Details</h2>
                {profileDetailSections.map((section, sectionIndex) => (
                  <div key={section.label} className={sectionIndex === 0 ? '' : 'border-t border-[#e2e8f0] pt-5'}>
                    <h3 className="mb-3 text-sm font-medium">{section.label}</h3>
                    <div className="flex flex-col gap-3">
                      {section.rows.map((row, rowIndex) => (
                        <div key={`${section.label}-${rowIndex}`} className="grid gap-3 text-[13px] lg:grid-cols-2 lg:gap-10">
                          {row.map(([label, value]) => (
                            <div key={label} className="flex min-w-0 gap-2">
                              <span className="shrink-0 text-[#525252]">{label}:</span>
                              <strong className={`min-w-0 break-words font-medium ${value ? 'text-[#212124]' : 'text-[#a3a3a3]'}`}>{value || '—'}</strong>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </section>

              <details className="rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3 text-sm">
                <summary className="cursor-pointer font-medium">Validation History</summary>
                <div className="mt-3 flex flex-col gap-3">
                  {(detail.stage_history ?? []).length === 0 && <p className="text-xs text-[#525252]">No history recorded yet.</p>}
                  {(detail.stage_history ?? []).map((stage, index) => (
                    <div key={`${stage.stage}-${index}`} className="flex flex-wrap justify-between gap-2 text-xs">
                      <span className="font-medium">{stage.stage}</span>
                      <span className="text-[#737373]">{new Date(stage.started_at).toLocaleString()}</span>
                      {stage.remarks && <span className="w-full text-[#525252]">{stage.remarks}</span>}
                    </div>
                  ))}
                </div>
              </details>

              <div className="flex min-h-[62px] flex-wrap items-start justify-between gap-3">
                <button type="button" onClick={() => setViewState('queue')} className="flex h-12 w-[200px] items-center justify-center rounded-[10px] px-5 text-[15px] font-medium text-[#f54a00] hover:bg-[#feefe9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">Back to Applications</button>
                <div className="flex flex-wrap justify-end gap-3">
                  <button type="button" onClick={() => setShowEditModal(true)} disabled={detail.status !== 'Pending' || selectedIsSynthetic} title={selectedIsSynthetic ? 'Demo applicants cannot be edited' : undefined} className="h-12 rounded-[10px] border border-[#e2e8f0] bg-white px-4 text-[13px] font-medium disabled:opacity-50">Edit Application Data</button>
                  {selectedIsSynthetic ? (
                    <p className="self-center text-sm font-medium text-amber-700">Demo applicant — decisions are disabled.</p>
                  ) : detail.status === 'Pending' ? (
                    <>
                      <button type="button" onClick={() => { setDecisionError(null); setRejectReason(''); setDecisionModal('Rejected') }} className="h-12 rounded-[10px] border border-[#d4161c] bg-white px-4 text-[13px] font-medium text-[#d4161c]">Reject Application</button>
                      <button type="button" onClick={() => { setDecisionError(null); setDecisionModal('Approved') }} className="h-12 rounded-[10px] bg-[#17a34a] px-4 text-[13px] font-medium text-white">Approve Application</button>
                    </>
                  ) : <p className="self-center text-sm text-[#525252]">Application {detail.status.toLowerCase()}{detail.remarks ? ` — ${detail.remarks}` : ''}</p>}
                </div>
              </div>
            </>
          )}
        </main>

        <Modal
          open={showDocumentsModal && previewDocument === null && rejectDocument === null}
          onClose={() => setShowDocumentsModal(false)}
          title="Uploaded Documents"
          description={`Submitted by ${selectedApplicantName}`}
          className="max-h-[90vh] max-w-[640px] overflow-hidden rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div>h2]:sr-only [&>div>p]:sr-only"
        >
          <div className="-mx-6 -mb-6 -mt-10 flex h-[576px] max-h-[calc(90vh-2px)] flex-col gap-1 px-7 pb-6 pt-7">
            <div className="flex h-8 shrink-0 items-center justify-between">
              <h2 className="text-xl font-medium">Uploaded Documents</h2>
              <button type="button" onClick={() => setShowDocumentsModal(false)} aria-label="Close uploaded documents" className="flex size-11 items-center justify-center rounded-lg hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">
                <img src={`${applicantReviewAssets}close.svg`} alt="" className="size-[22px]" />
              </button>
            </div>
            <p className="shrink-0 text-[13px] text-[#525252]">Submitted by {selectedApplicantName} — click any file to preview</p>
            <div className="h-[14px] shrink-0" />
            <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-x-hidden overflow-y-auto pr-1">
              {reviewDocumentGroups.map((group) => (
                <section key={group.label} aria-labelledby={`document-group-${group.label.replace(/\s+/g, '-').toLowerCase()}`} className="flex shrink-0 flex-col gap-2">
                  <h3 id={`document-group-${group.label.replace(/\s+/g, '-').toLowerCase()}`} className="text-[13px] font-medium text-[#525252]">{group.label}</h3>
                  {group.documents.map((document) => (
                    <div key={document.id} className="flex min-h-10 items-center gap-2.5 rounded-lg border border-[#e2e8f0] px-3 py-2.5">
                      <img src={`${applicantReviewAssets}document.svg`} alt="" className="size-[18px] shrink-0" />
                      <span className="min-w-0 flex-1 truncate text-[13px]">{document.original_filename}</span>
                      <button type="button" onClick={() => setPreviewDocument(document)} aria-haspopup="dialog" className="shrink-0 text-[13px] font-medium text-[#f54a00] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">View</button>
                      <button type="button" onClick={() => { setRejectDocument(document); setDocumentRejectionReason(''); setDocumentRejectionError(null) }} aria-haspopup="dialog" className="shrink-0 text-[13px] font-medium text-[#e7000b] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]">Reject</button>
                    </div>
                  ))}
                  {group.documents.length === 0 && <p className="rounded-lg border border-dashed border-[#e2e8f0] px-3 py-2.5 text-[13px] text-[#737373]">No documents uploaded</p>}
                </section>
              ))}
            </div>
          </div>
        </Modal>

        <Modal
          open={rejectDocument !== null}
          onClose={() => { setRejectDocument(null); setDocumentRejectionError(null) }}
          title="Reject Document"
          description={rejectDocument?.original_filename}
          className="max-w-[460px] overflow-hidden rounded-[20px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.16)] [&>div>h2]:sr-only [&>div>p]:sr-only"
        >
          {rejectDocument && (
            <div className="-mx-6 -mb-6 -mt-10 flex flex-col gap-4 px-7 pb-6 pt-7">
              <div className="flex h-8 items-center justify-between">
                <h2 className="text-[19px] font-medium">Reject Document</h2>
                <button type="button" onClick={() => { setRejectDocument(null); setDocumentRejectionError(null) }} aria-label="Close reject document dialog" className="flex size-11 items-center justify-center rounded-lg hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]">
                  <img src={`${applicantReviewAssets}close.svg`} alt="" className="size-[22px]" />
                </button>
              </div>
              <div className="flex w-fit items-center gap-2 rounded-lg bg-[#f9f9f9] px-3 py-2">
                <img src={`${applicantReviewAssets}reject-document.svg`} alt="" className="size-4" />
                <span className="text-[13px] font-medium">{rejectDocument.original_filename}</span>
              </div>
              <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                Reason for rejection
                <textarea
                  value={documentRejectionReason}
                  onChange={(event) => { setDocumentRejectionReason(event.target.value); setDocumentRejectionError(null) }}
                  rows={3}
                  required
                  placeholder="e.g. Image is blurry, please re-upload a clear scanned copy"
                  className="h-20 resize-none rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13px] font-normal outline-none placeholder:text-[#737373] focus:border-[#e7000b] focus:ring-2 focus:ring-[#e7000b]/20"
                />
              </label>
              <p className="text-xs text-[#525252]">The applicant will see this note and be asked to re-upload this document.</p>
              {documentRejectionError && (
                <p role="alert" className={`rounded-lg px-3 py-2 text-xs ${documentRejectionReason.trim() ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-[#b91c1c]'}`}>{documentRejectionError}</p>
              )}
              <div className="flex h-12 gap-3">
                <button type="button" onClick={() => { setRejectDocument(null); setDocumentRejectionError(null) }} className="flex h-12 w-[140px] items-center justify-center rounded-[10px] text-base font-medium hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">Cancel</button>
                <button
                  type="button"
                  onClick={() => setDocumentRejectionError(documentRejectionReason.trim() ? 'Document-level rejection is not connected to an approved server workflow. No changes were saved.' : 'A reason is required when rejecting a document.')}
                  className="h-12 min-w-0 flex-1 rounded-[10px] bg-[#e7000b] text-[15px] font-medium text-white hover:bg-[#c9000a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]"
                >
                  Reject Document
                </button>
              </div>
            </div>
          )}
        </Modal>

        <Modal
          open={previewDocument !== null}
          onClose={() => setPreviewDocument(null)}
          title={`${reviewDocumentGroups.find((group) => group.documents.some((document) => document.id === previewDocument?.id))?.label ?? 'Uploaded'} Document`}
          description={previewDocument?.original_filename}
          className="max-h-[90vh] max-w-[560px] overflow-hidden rounded-2xl shadow-[0_8px_24px_-2px_rgba(0,0,0,0.15)] [&>div>h2]:sr-only [&>div>p]:sr-only"
        >
          {previewDocument && (
            <div className="-mx-6 -mb-6 -mt-10 flex flex-col gap-5 p-8">
              <div className="flex min-h-8 items-center justify-between gap-4">
                <h2 className="min-w-0 truncate text-[22px] font-medium">{reviewDocumentGroups.find((group) => group.documents.some((document) => document.id === previewDocument.id))?.label ?? 'Uploaded'} — Document</h2>
                <button type="button" onClick={() => setPreviewDocument(null)} aria-label="Close document preview" className="flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">
                  <img src={`${applicantReviewAssets}preview-close.svg`} alt="" className="size-6" />
                </button>
              </div>
              <div className="flex h-[220px] w-full flex-col items-center justify-center gap-2.5 overflow-hidden rounded-[10px] border border-[#e2e8f0] bg-[#f9f9f9] p-4">
                {previewDocument.preview_url && previewDocument.file_type?.startsWith('image/') ? (
                  <img src={previewDocument.preview_url} alt={`Preview of ${previewDocument.document_name}`} className="max-h-[188px] max-w-full object-contain" />
                ) : (
                  <>
                    <img src={`${applicantReviewAssets}preview-document.svg`} alt="" className="size-12" />
                    <p className="max-w-full truncate text-sm font-medium text-[#171717]">{previewDocument.original_filename}</p>
                    <p className="text-center text-xs text-[#525252]">Preview not available — use Download to view the full file</p>
                  </>
                )}
              </div>
              <div className="flex min-h-[45px] items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{previewDocument.original_filename}</p>
                  <p className="mt-0.5 text-xs text-[#525252]">
                    {previewDocument.file_size ? `${previewDocument.file_size >= 1024 * 1024 ? `${(previewDocument.file_size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(previewDocument.file_size / 1024))} KB`} — ` : ''}
                    Uploaded {new Date(previewDocument.uploaded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
                <span className="flex h-9 shrink-0 items-center gap-[7px] rounded-[20px] border border-[#e2e8f0] bg-white px-[14px] text-sm font-medium text-[#17a34a]">
                  <img src={`${applicantReviewAssets}done.svg`} alt="" className="size-4" />
                  Done
                </span>
              </div>
              <div className="flex h-16 gap-3">
                <button type="button" onClick={() => setPreviewDocument(null)} className="flex h-[62px] w-[150px] items-center justify-center rounded-[10px] text-base font-medium hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">Close</button>
                {previewDocument.preview_url ? (
                  <a href={previewDocument.preview_url} target="_blank" rel="noreferrer" download className="flex h-[62px] min-w-0 flex-1 items-center justify-center rounded-[10px] bg-[#f54a00] text-base font-medium text-white hover:bg-[#d94100] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">Download</a>
                ) : (
                  <button type="button" disabled className="h-[62px] min-w-0 flex-1 rounded-[10px] bg-[#f54a00] text-base font-medium text-white opacity-50">Download</button>
                )}
              </div>
            </div>
          )}
        </Modal>

        <EditApplicationModal
          open={showEditModal}
          detail={detail}
          onClose={() => setShowEditModal(false)}
          submitting={updateMutation.isPending}
          onSubmit={async (payload) => {
            const result = await updateMutation.mutateAsync({ applicantId: selectedId!, payload })
            if (result.error) return result.error
            refetchDetail()
            setSuccessMsg('Application data corrected.')
            return null
          }}
        />

        {decisionDialog}
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]">
      {sidebarNav}
      <main className="flex min-w-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto px-4 pb-8 pt-8 sm:px-8 md:pt-10 lg:px-10">
        <header className="flex shrink-0 flex-col gap-1">
          <h1 className="text-[26px] font-medium leading-normal">Applicants</h1>
          <p className="text-sm leading-normal text-[#525252]">Review submitted applications and decide to approve or reject</p>
        </header>

        {successMsg && <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}
        {usingSyntheticApplicant && <AlertBanner variant="warning" message="Live applications are unavailable. Showing demo data for Michael Torres; approval and rejection are disabled." />}

        <section aria-labelledby="applications-list-heading" aria-busy={queueLoading} className="w-full overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
          <h2 id="applications-list-heading" className="flex h-[35px] items-center bg-[#f9f9f9] px-4 text-[11px] font-medium text-[#525252] sm:px-6">APPLICANT</h2>
          {queueLoading && <div role="status" className="flex h-64 items-center justify-center"><span className="size-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" /><span className="sr-only">Loading applications</span></div>}
          {queueError && !usingSyntheticApplicant && (
            <div role="alert" className="flex min-h-40 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-[#525252]">
              <p>Unable to load pending applications.</p>
              <button type="button" onClick={() => void refetchQueue()} className="rounded-lg border border-[#e2e8f0] bg-white px-4 py-2 font-medium text-[#0d0d0d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">Retry</button>
            </div>
          )}
          {!queueLoading && (!queueError || usingSyntheticApplicant) && applications.map((application, index) => {
            const applicantName = `${application.profile.first_name} ${application.profile.last_name}`
            const isSyntheticApplication = application.id === SYNTHETIC_APPLICATION_ID
            return (
              <article key={application.id} className="flex min-h-[70px] flex-col justify-between gap-3 border-b border-[#e2e8f0] px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:px-6 sm:py-2">
                <div className="flex min-w-0 items-center gap-3.5">
                  <img src={applicantAvatars[index % applicantAvatars.length]} alt="" width="40" height="40" className="size-10 shrink-0 rounded-full object-cover" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-medium leading-normal">{applicantName}</h3>
                      {isSyntheticApplication && <span className="shrink-0 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">Demo data</span>}
                    </div>
                    <p className="mt-0.5 text-xs leading-normal text-[#525252]">
                      Submitted {application.date_applied ? new Date(application.date_applied).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'date unavailable'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  <button type="button" onClick={() => openReview(application)} className="flex h-10 min-w-[80px] items-center justify-center rounded-lg px-4 text-[13px] font-medium text-[#212124] hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700] sm:w-[90px]" aria-label={`Review ${applicantName}`}>Review</button>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`Approve ${applicantName}`}
                    disabled={decideMutation.isPending || isSyntheticApplication}
                    title={isSyntheticApplication ? 'Demo applicants cannot be approved' : undefined}
                    onClick={() => { setSelectedId(application.id); setDecisionError(null); setDecisionModal('Approved') }}
                    className="flex h-10 min-w-[104px] items-center justify-center gap-1.5 rounded-lg bg-[#17a34a] px-4 text-[13px] font-medium text-white hover:bg-[#13863d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13863d] disabled:opacity-50 sm:w-[110px]"
                  >
                    <img src={`${applicantsAssets}approve.svg`} alt="" width="15" height="15" />
                    Approve
                  </button>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`Reject ${applicantName}`}
                    disabled={decideMutation.isPending || isSyntheticApplication}
                    title={isSyntheticApplication ? 'Demo applicants cannot be rejected' : undefined}
                    onClick={() => { setSelectedId(application.id); setRejectReason(''); setDecisionError(null); setDecisionModal('Rejected') }}
                    className="flex h-10 min-w-[96px] items-center justify-center gap-1.5 rounded-lg border border-[#d4161c] bg-white px-4 text-[13px] font-medium text-[#d4161c] hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4161c] disabled:opacity-50 sm:w-[100px]"
                  >
                    <img src={`${applicantsAssets}reject.svg`} alt="" width="15" height="15" />
                    Reject
                  </button>
                </div>
              </article>
            )
          })}
          {!queueLoading && (!queueError || usingSyntheticApplicant) && applications.length === 0 && <p role="status" className="flex min-h-40 items-center justify-center px-6 text-center text-sm text-[#525252]">No pending applications.</p>}
        </section>
      </main>
      {decisionDialog}
    </div>
  )
}

interface EditApplicationModalProps {
  open: boolean
  detail: ApplicationReviewDetail | null
  onClose: () => void
  submitting: boolean
  onSubmit: (payload: ApplicationCorrectionPayload) => Promise<string | null>
}

/**
 * Correction form for the review view (US-3.4 AC: "correct or edit applicant
 * submitted data"). Education / employment rows carry their existing id so the
 * server updates them; rows the HR staff deletes are omitted and the server
 * removes them. Profile name, personal, and legal sections replace stored data.
 */
function EditApplicationModal({ open, detail, onClose, submitting, onSubmit }: EditApplicationModalProps) {
  const [firstName, setFirstName] = useState('')
  const [middleName, setMiddleName] = useState('')
  const [lastName, setLastName] = useState('')
  const [personal, setPersonal] = useState<Record<string, string>>({})
  const [legal, setLegal] = useState<Record<string, string>>({})
  const [education, setEducation] = useState<Array<{ id?: string; level: string; school: string; course: string; from_year: string; to_year: string; graduated: boolean }>>([])
  const [employment, setEmployment] = useState<Array<{ id?: string; company_name: string; start_date: string; end_date: string; reason_for_leaving: string }>>([])
  const [error, setError] = useState<string | null>(null)

  // Seed the form from the application being reviewed — once per open, and
  // re-seeded if a different application is reviewed (mirrors the
  // initialized/initialRecord pattern in RecordFormModal).
  useEffect(() => {
    if (!open || !detail) return
    setFirstName(detail.profile.first_name)
    setMiddleName(detail.profile.middle_name ?? '')
    setLastName(detail.profile.last_name)
    const pi = detail.personal_information
    setPersonal({
      birth_date: pi?.birth_date?.slice(0, 10) ?? '',
      number_of_children: String(pi?.number_of_children ?? 0),
      birth_place: pi?.birth_place ?? '',
      gender: pi?.gender ?? '',
      civil_status: pi?.civil_status ?? '',
      citizenship: pi?.citizenship ?? '',
      religion: pi?.religion ?? '',
      address: pi?.address ?? '',
      contact_number: pi?.contact_number ?? '',
      father_name: pi?.father_name ?? '',
      mother_name: pi?.mother_name ?? '',
      spouse_name: pi?.spouse_name ?? '',
      language: pi?.language ?? '',
      emergency_contact: pi?.emergency_contact ?? '',
      emergency_contact_number: pi?.emergency_contact_number ?? '',
      emergency_contact_relationship: pi?.emergency_contact_relationship ?? '',
    })
    const lg = detail.legal_information
    setLegal({
      sss_number: lg?.sss_number ?? '',
      pagibig_number: lg?.pagibig_number ?? '',
      philhealth_number: lg?.philhealth_number ?? '',
      tin_number: lg?.tin_number ?? '',
    })
    setEducation(
      (detail.educational_background ?? []).map((e) => ({
        id: e.id,
        level: e.level,
        school: e.school ?? '',
        course: e.course ?? '',
        from_year: e.from_year != null ? String(e.from_year) : '',
        to_year: e.to_year != null ? String(e.to_year) : '',
        graduated: Boolean(e.graduated),
      }))
    )
    setEmployment(
      (detail.employment_history ?? []).map((e) => ({
        id: e.id,
        company_name: e.company_name ?? '',
        start_date: e.start_date?.slice(0, 10) ?? '',
        end_date: e.end_date?.slice(0, 10) ?? '',
        reason_for_leaving: e.reason_for_leaving ?? '',
      }))
    )
    setError(null)
  }, [open, detail])

  if (!open || !detail) return null

  const handleEducationChange = (index: number, field: string, value: string | boolean) => {
    setEducation((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)))
  }

  const handleEmploymentChange = (index: number, field: string, value: string) => {
    setEmployment((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!firstName.trim() || !lastName.trim()) {
      setError('First name and last name are required.')
      return
    }

    const payload: ApplicationCorrectionPayload = {
      profile: {
        first_name: firstName.trim(),
        middle_name: middleName.trim() || null,
        last_name: lastName.trim(),
      },
      personal_information: {
        birth_date: personal.birth_date || null,
        number_of_children: Number(personal.number_of_children ?? 0) || 0,
        birth_place: personal.birth_place || null,
        gender: personal.gender || null,
        civil_status: personal.civil_status || null,
        citizenship: personal.citizenship || null,
        religion: personal.religion || null,
        address: personal.address || null,
        contact_number: personal.contact_number || null,
        father_name: personal.father_name || null,
        mother_name: personal.mother_name || null,
        spouse_name: personal.spouse_name || null,
        language: personal.language || null,
        emergency_contact: personal.emergency_contact || null,
        emergency_contact_number: personal.emergency_contact_number || null,
        emergency_contact_relationship: personal.emergency_contact_relationship || null,
      },
      legal_information: {
        sss_number: legal.sss_number || null,
        pagibig_number: legal.pagibig_number || null,
        philhealth_number: legal.philhealth_number || null,
        tin_number: legal.tin_number || null,
      },
      educational_background: education.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        level: row.level as EducationLevel,
        school: row.school || null,
        course: row.course || null,
        from_year: row.from_year ? Number(row.from_year) : null,
        to_year: row.to_year ? Number(row.to_year) : null,
        graduated: row.graduated,
      })),
      employment_history: employment
        .filter((row) => row.company_name.trim())
        .map((row) => ({
          ...(row.id ? { id: row.id } : {}),
          company_name: row.company_name.trim(),
          start_date: row.start_date || null,
          end_date: row.end_date || null,
          reason_for_leaving: row.reason_for_leaving || null,
        })),
    }

    const err = await onSubmit(payload)
    if (err) {
      setError(err)
      return
    }
    onClose()
  }

  const personalFields: Array<[keyof typeof personal, string]> = [
    ['birth_place', 'Birth Place'],
    ['gender', 'Gender'],
    ['civil_status', 'Civil Status'],
    ['citizenship', 'Citizenship'],
    ['religion', 'Religion'],
    ['address', 'Address'],
    ['contact_number', 'Contact Number'],
    ['number_of_children', 'Number of Children'],
    ['father_name', "Father's Name"],
    ['mother_name', "Mother's Name"],
    ['spouse_name', 'Spouse Name'],
    ['language', 'Language'],
    ['emergency_contact', 'Emergency Contact'],
    ['emergency_contact_number', 'Emergency Contact Number'],
    ['emergency_contact_relationship', 'Emergency Contact Relationship'],
  ]

  return (
    <Modal open={open} onClose={onClose} title="Correct Application Data" description={`Fix incorrect submitted data for ${detail.application_no}. Changes are recorded in the audit trail.`} className="max-w-2xl">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {error && <AlertBanner variant="error" message={error} />}

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-bold uppercase tracking-wide">Name</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" required className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
            <input value={middleName} onChange={(e) => setMiddleName(e.target.value)} placeholder="Middle name" className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" required className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-bold uppercase tracking-wide">Personal Information</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-[#525252]">
              Birth Date
              <input type="date" value={personal.birth_date ?? ''} onChange={(e) => setPersonal((p) => ({ ...p, birth_date: e.target.value }))} className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
            </label>
            {personalFields.map(([key, label]) => (
              <label key={key} className="flex flex-col gap-1 text-xs font-medium text-[#525252]">
                {label}
                <input value={personal[key] ?? ''} onChange={(e) => setPersonal((p) => ({ ...p, [key]: e.target.value }))} className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-bold uppercase tracking-wide">Government IDs</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {([['sss_number', 'SSS Number'], ['philhealth_number', 'PhilHealth Number'], ['pagibig_number', 'Pag-IBIG Number'], ['tin_number', 'TIN Number']] as Array<[keyof typeof legal, string]>).map(([key, label]) => (
              <label key={key} className="flex flex-col gap-1 text-xs font-medium text-[#525252]">
                {label}
                <input value={legal[key] ?? ''} onChange={(e) => setLegal((p) => ({ ...p, [key]: e.target.value }))} className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-bold uppercase tracking-wide">Educational Background</legend>
          {education.map((row, index) => (
            <div key={row.id ?? `new-${index}`} className="grid gap-2 rounded-lg border border-[#eef0f2] p-3 sm:grid-cols-2">
              <select value={row.level} onChange={(e) => handleEducationChange(index, 'level', e.target.value)} className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]">
                {EDUCATION_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
              <input value={row.school} onChange={(e) => handleEducationChange(index, 'school', e.target.value)} placeholder="School" className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              <input value={row.course} onChange={(e) => handleEducationChange(index, 'course', e.target.value)} placeholder="Course" className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={row.from_year} onChange={(e) => handleEducationChange(index, 'from_year', e.target.value)} placeholder="From (year)" className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
                <input type="number" value={row.to_year} onChange={(e) => handleEducationChange(index, 'to_year', e.target.value)} placeholder="To (year)" className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-[#525252]">
                <input type="checkbox" checked={row.graduated} onChange={(e) => handleEducationChange(index, 'graduated', e.target.checked)} />
                Graduated
              </label>
              <button type="button" onClick={() => setEducation((prev) => prev.filter((_, i) => i !== index))} className="justify-self-start text-xs font-medium text-[#db2626] hover:underline">
                Remove row
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setEducation((prev) => [...prev, { level: 'College', school: '', course: '', from_year: '', to_year: '', graduated: false }])} className="justify-self-start text-xs font-medium text-[#f54a00] hover:underline">
            + Add education row
          </button>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-bold uppercase tracking-wide">Employment History</legend>
          {employment.map((row, index) => (
            <div key={row.id ?? `new-${index}`} className="grid gap-2 rounded-lg border border-[#eef0f2] p-3 sm:grid-cols-2">
              <input value={row.company_name} onChange={(e) => handleEmploymentChange(index, 'company_name', e.target.value)} placeholder="Company name" className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              <input value={row.reason_for_leaving} onChange={(e) => handleEmploymentChange(index, 'reason_for_leaving', e.target.value)} placeholder="Reason for leaving" className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              <label className="flex flex-col gap-1 text-xs font-medium text-[#525252]">
                Start Date
                <input type="date" value={row.start_date} onChange={(e) => handleEmploymentChange(index, 'start_date', e.target.value)} className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#525252]">
                End Date
                <input type="date" value={row.end_date} onChange={(e) => handleEmploymentChange(index, 'end_date', e.target.value)} className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#f54a00]" />
              </label>
              <button type="button" onClick={() => setEmployment((prev) => prev.filter((_, i) => i !== index))} className="justify-self-start text-xs font-medium text-[#db2626] hover:underline">
                Remove row
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setEmployment((prev) => [...prev, { company_name: '', start_date: '', end_date: '', reason_for_leaving: '' }])} className="justify-self-start text-xs font-medium text-[#f54a00] hover:underline">
            + Add employment row
          </button>
        </fieldset>

        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="h-11 flex-1 rounded-lg border border-[#e2e8f0] bg-white font-medium">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="h-11 flex-1 rounded-lg bg-[#f54a00] font-medium text-white hover:bg-[#d43f00] disabled:opacity-50">
            {submitting ? 'Saving...' : 'Save Corrections'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
