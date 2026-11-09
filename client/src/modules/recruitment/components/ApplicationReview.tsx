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
  ReviewDocument,
} from '@/modules/applicants/api/applicant.api'
import Modal from '@/shared/components/Modal'
import AlertBanner from '@/shared/components/AlertBanner'
import { useRole } from '@/modules/auth/hooks/useRole'
import { cn } from '@/lib/utils'
import { ADMIN_NAVIGATION } from '@/shared/navigation/adminNavigation'

const applicantsAssets = '/images/applicants-6583/'
const staffAssets = '/images/staff/'
const ownerAssets = '/images/owner/'
const applicantAvatars = [
  `${applicantsAssets}applicant-michael.png`,
  `${applicantsAssets}applicant-grace.png`,
  `${applicantsAssets}applicant-daniel.png`,
  `${applicantsAssets}applicant-jasmine.png`,
]

type ViewState = 'queue' | 'review'

const STATUS_STYLES: Record<string, string> = {
  Pending: 'bg-[#feefe9] text-[#f54a00]',
  Approved: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-red-50 text-red-600',
  Hired: 'bg-blue-50 text-blue-700',
}

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center justify-center rounded-[14px] px-2.5 text-xs font-medium',
        STATUS_STYLES[status] || 'bg-[#f2f2f2] text-[#525252]'
      )}
    >
      {status}
    </span>
  )
}

function ReviewRow({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#eef0f2] py-2 last:border-0">
      <span className="shrink-0 text-xs font-medium text-[#525252]">{label}</span>
      <span className="break-words text-right text-sm text-[#0d0d0d]">
        {value || <span className="text-[#c8c8c8]">—</span>}
      </span>
    </div>
  )
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isImage(fileType: string | null, filename: string): boolean {
  if (fileType?.startsWith('image/')) return true
  return /\.(png|jpe?g|gif|webp)$/i.test(filename)
}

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

  const displayName = user.user_metadata?.full_name || 'HR Staff'
  const { data: userRole } = useRole(user.id)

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
  } = useApplicationForReview(viewState === 'review' ? selectedId : null)
  const detail = detailData ?? null

  const updateMutation = useUpdateApplicationData()
  const decideMutation = useDecideApplication()

  const applications = queueData?.data ?? []
  const totalCount = queueData?.count ?? 0
  const selectedApplication = applications.find((application) => application.id === selectedId)
  const selectedApplicantName = detail
    ? `${detail.profile.first_name} ${detail.profile.last_name}`
    : selectedApplication
      ? `${selectedApplication.profile.first_name} ${selectedApplication.profile.last_name}`
      : 'This applicant'

  const openReview = (application: ApplicationReviewListItem) => {
    setSelectedId(application.id)
    setViewState('review')
    setSuccessMsg(null)
  }

  const handleDecision = async () => {
    if (!selectedId || !decisionModal) return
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
                aria-label={queueLoading ? 'Loading pending applications' : queueError ? 'Application count unavailable' : `${totalCount} pending applications`}
                className="hidden min-w-[20px] items-center justify-center rounded-[10px] bg-[#e7000b] px-[7px] py-0.5 text-[11px] font-medium text-white md:flex"
              >
                {queueLoading ? '…' : queueError ? '!' : totalCount}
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
        <main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1120px]">
            <div className="mb-6 flex items-center gap-3">
              <button type="button" onClick={() => setViewState('queue')} className="text-sm font-medium text-[#525252] hover:text-[#f54a00]">← Back to applications</button>
              {detail && <h1 className="text-2xl font-medium">{detail.profile.first_name} {detail.profile.last_name}</h1>}
              {detail && <StatusPill status={detail.status} />}
            </div>

            {successMsg && <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}
            {detailError && (
              <AlertBanner variant="error" message="Failed to load application details." onDismiss={() => setViewState('queue')} />
            )}

            {detailLoading || !detail ? (
              <div className="flex h-64 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" />
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
                <div className="flex flex-col gap-6">
                  {/* --- Review sections with edit --- */}
                  <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-lg font-medium">Application Review</h2>
                      <button
                        type="button"
                        onClick={() => setShowEditModal(true)}
                        disabled={detail.status !== 'Pending'}
                        title={detail.status !== 'Pending' ? 'Only pending applications can be edited' : undefined}
                        className="rounded-[10px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-[13px] font-medium disabled:opacity-50"
                      >
                        Edit Application Data
                      </button>
                    </div>
                    <p className="text-xs text-[#525252]">
                      Application No. <strong className="text-[#0d0d0d]">{detail.application_no}</strong> · Applied{' '}
                      {new Date(detail.date_applied).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                    <div className="mt-4">
                      <ReviewRow label="Name" value={`${detail.profile.first_name} ${detail.profile.middle_name ?? ''} ${detail.profile.last_name}`.replace(/\s+/g, ' ').trim()} />
                    </div>
                  </section>

                  <ReviewDataSections detail={detail} />

                  {/* --- Documents with previews --- */}
                  <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                    <h2 className="text-lg font-medium">Submitted Documents</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {detail.documents.map((doc) => (
                        <DocumentPreviewCard key={doc.id} doc={doc} />
                      ))}
                      {detail.documents.length === 0 && (
                        <p className="text-sm text-[#525252]">No documents were submitted with this application.</p>
                      )}
                    </div>
                  </section>
                </div>

                <div className="flex flex-col gap-6">
                  {/* --- Decision panel --- */}
                  <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                    <h2 className="text-base font-medium">Review Decision</h2>
                    {detail.status === 'Pending' ? (
                      <>
                        <p className="mt-2 text-xs text-[#525252]">Your decision is recorded in the audit trail and the applicant is notified in-dashboard.</p>
                        <div className="mt-4 flex flex-col gap-3">
                          <button
                            type="button"
                            onClick={() => { setDecisionError(null); setDecisionModal('Approved') }}
                            disabled={decideMutation.isPending}
                            className="h-11 rounded-lg bg-emerald-600 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Approve Application
                          </button>
                          <button
                            type="button"
                            onClick={() => { setDecisionError(null); setRejectReason(''); setDecisionModal('Rejected') }}
                            disabled={decideMutation.isPending}
                            className="h-11 rounded-lg border border-[#e2e8f0] bg-white font-medium text-[#db2626] hover:bg-[#fef2f2] disabled:opacity-50"
                          >
                            Reject Application
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="mt-3">
                        <p className="text-sm">This application has been <strong>{detail.status.toLowerCase()}</strong>.</p>
                        {detail.remarks && <p className="mt-2 text-xs text-[#525252]">Remarks: {detail.remarks}</p>}
                      </div>
                    )}
                  </section>

                  {/* --- Stage history (validation history) --- */}
                  <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
                    <h2 className="text-base font-medium">Validation History</h2>
                    <div className="mt-3 flex flex-col gap-4">
                      {(detail.stage_history ?? []).length === 0 && <p className="text-xs text-[#525252]">No history recorded yet.</p>}
                      {(detail.stage_history ?? []).map((s, i) => (
                        <div key={i} className="flex flex-col gap-0.5 text-xs">
                          <div className="flex justify-between font-medium">
                            <span>{s.stage}</span>
                            <span className="text-[#a3a3a3]">{new Date(s.started_at).toLocaleString()}</span>
                          </div>
                          {s.remarks && <span className="text-[#525252]">{s.remarks}</span>}
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            )}
          </div>
        </main>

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

        <section aria-labelledby="applications-list-heading" aria-busy={queueLoading} className="w-full overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
          <h2 id="applications-list-heading" className="flex h-[35px] items-center bg-[#f9f9f9] px-4 text-[11px] font-medium text-[#525252] sm:px-6">APPLICANT</h2>
          {queueLoading && <div role="status" className="flex h-64 items-center justify-center"><span className="size-8 animate-spin rounded-full border-4 border-[#f54a00] border-t-transparent" /><span className="sr-only">Loading applications</span></div>}
          {queueError && (
            <div role="alert" className="flex min-h-40 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-[#525252]">
              <p>Unable to load pending applications.</p>
              <button type="button" onClick={() => void refetchQueue()} className="rounded-lg border border-[#e2e8f0] bg-white px-4 py-2 font-medium text-[#0d0d0d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]">Retry</button>
            </div>
          )}
          {!queueLoading && !queueError && applications.map((application, index) => {
            const applicantName = `${application.profile.first_name} ${application.profile.last_name}`
            return (
              <article key={application.id} className="flex min-h-[70px] flex-col justify-between gap-3 border-b border-[#e2e8f0] px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:px-6 sm:py-2">
                <div className="flex min-w-0 items-center gap-3.5">
                  <img src={applicantAvatars[index % applicantAvatars.length]} alt="" width="40" height="40" className="size-10 shrink-0 rounded-full object-cover" />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium leading-normal">{applicantName}</h3>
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
                    disabled={decideMutation.isPending}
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
                    disabled={decideMutation.isPending}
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
          {!queueLoading && !queueError && applications.length === 0 && <p role="status" className="flex min-h-40 items-center justify-center px-6 text-center text-sm text-[#525252]">No pending applications.</p>}
        </section>
      </main>
      {decisionDialog}
    </div>
  )
}

/** Personal / legal / education / employment sections of the review view. */
function ReviewDataSections({ detail }: { detail: ApplicationReviewDetail }) {
  const pi = detail.personal_information
  const legal = detail.legal_information
  return (
    <>
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-medium">Personal Information</h2>
        <div className="mt-3">
          <ReviewRow label="Birth Date" value={pi?.birth_date ?? null} />
          <ReviewRow label="Birth Place" value={pi?.birth_place ?? null} />
          <ReviewRow label="Gender" value={pi?.gender ?? null} />
          <ReviewRow label="Civil Status" value={pi?.civil_status ?? null} />
          <ReviewRow label="Citizenship" value={pi?.citizenship ?? null} />
          <ReviewRow label="Religion" value={pi?.religion ?? null} />
          <ReviewRow label="Height / Weight" value={pi ? `${pi.height ?? '—'} / ${pi.weight ?? '—'}` : null} />
          <ReviewRow label="Address" value={pi?.address ?? null} />
          <ReviewRow label="Contact Number" value={pi?.contact_number ?? null} />
          <ReviewRow label="Father / Mother" value={pi ? `${pi.father_name ?? '—'} / ${pi.mother_name ?? '—'}` : null} />
          <ReviewRow label="Spouse" value={pi?.spouse_name ?? null} />
          <ReviewRow label="Children" value={pi ? String(pi.number_of_children ?? 0) : null} />
          <ReviewRow label="Language" value={pi?.language ?? null} />
          <ReviewRow label="Emergency Contact" value={pi ? `${pi.emergency_contact ?? '—'} (${pi.emergency_contact_relationship ?? '—'}) · ${pi.emergency_contact_number ?? '—'}` : null} />
        </div>
      </section>

      <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-medium">Government IDs (Legal Information)</h2>
        <div className="mt-3">
          <ReviewRow label="SSS Number" value={legal?.sss_number ?? null} />
          <ReviewRow label="PhilHealth Number" value={legal?.philhealth_number ?? null} />
          <ReviewRow label="Pag-IBIG Number" value={legal?.pagibig_number ?? null} />
          <ReviewRow label="TIN Number" value={legal?.tin_number ?? null} />
        </div>
      </section>

      <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-medium">Educational Background</h2>
        <div className="mt-3 flex flex-col gap-2">
          {(detail.educational_background ?? []).length === 0 && <p className="text-sm text-[#525252]">None recorded.</p>}
          {(detail.educational_background ?? []).map((e) => (
            <div key={e.id} className="rounded-lg border border-[#eef0f2] px-3 py-2 text-sm">
              <strong>{e.level}</strong>
              {e.school && <span className="text-[#525252]"> · {e.school}</span>}
              {e.course && <span className="text-[#525252]"> · {e.course}</span>}
              {(e.from_year || e.to_year) && <span className="text-[#525252]"> · {e.from_year ?? '?'}–{e.to_year ?? '?'}</span>}
              {e.graduated && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">Graduated</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-medium">Employment History</h2>
        <div className="mt-3 flex flex-col gap-2">
          {(detail.employment_history ?? []).length === 0 && <p className="text-sm text-[#525252]">None recorded.</p>}
          {(detail.employment_history ?? []).map((e) => (
            <div key={e.id} className="rounded-lg border border-[#eef0f2] px-3 py-2 text-sm">
              <strong>{e.company_name}</strong>
              {(e.start_date || e.end_date) && (
                <span className="text-[#525252]">
                  {' '}· {e.start_date ? new Date(e.start_date).toLocaleDateString() : '?'} – {e.end_date ? new Date(e.end_date).toLocaleDateString() : 'Present'}
                </span>
              )}
              {e.reason_for_leaving && <p className="text-xs text-[#525252]">Reason for leaving: {e.reason_for_leaving}</p>}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

/** A single submitted document with inline image preview or file link. */
function DocumentPreviewCard({ doc }: { doc: ReviewDocument }) {
  const [open, setOpen] = useState(false)
  const image = isImage(doc.file_type, doc.original_filename)
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[#eef0f2] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <strong className="block truncate text-sm font-medium">{doc.document_name}</strong>
          <span className="text-xs text-[#525252]">
            {doc.category} · {doc.original_filename}
            {doc.file_size ? ` · ${formatBytes(doc.file_size)}` : ''}
          </span>
        </div>
        <span className="shrink-0 rounded bg-[#f2f2f2] px-2 py-0.5 text-[11px] text-[#525252]">{doc.category}</span>
      </div>
      {doc.preview_url && image && (
        <button type="button" onClick={() => setOpen(true)} className="overflow-hidden rounded-md border border-[#eef0f2]">
          <img src={doc.preview_url} alt={doc.document_name} className="max-h-40 w-full object-cover" />
        </button>
      )}
      <div className="flex items-center gap-2">
        {doc.preview_url && (
          <a href={doc.preview_url} target="_blank" rel="noreferrer" className="text-xs font-medium text-[#f54a00] hover:underline">
            Open full preview ↗
          </a>
        )}
        {!doc.preview_url && <span className="text-xs text-[#a3a3a3]">Preview unavailable</span>}
      </div>
      {open && doc.preview_url && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onClick={() => setOpen(false)}>
          <img src={doc.preview_url} alt={doc.document_name} className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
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
