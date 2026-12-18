import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import AlertBanner from '@/shared/components/AlertBanner'
import NotificationBell from '@/shared/components/NotificationBell'
import SuccessModal from '@/shared/components/SuccessModal'
import {
  fetchMyDocuments,
  fetchMyProfile,
  replaceRejectedDocument,
  submitApplication,
  uploadFile,
  type ApplicantProfile,
  type MyApplicationDocument,
} from '../api/applicant.api'
import { useApplicationForm } from '../hooks/useApplicationForm'
import { summarizeDocumentGroup, type GroupStatus } from '../documentStatus'
import type { DocumentEntry } from '../types'
import ApplicantDocumentUploadModal from './ApplicantDocumentUploadModal'
import './ApplicantApplicationForm.css'

interface ApplicantApplicationFormProps {
  user: User
  onLogout: () => void | Promise<void>
}

type DocumentCategory = DocumentEntry['category']

interface DocumentRequirement {
  name: string
  category: DocumentCategory
  optional?: boolean
}

interface DocumentRequirementGroup {
  title: string
  requirements: DocumentRequirement[]
}

const STEP_LABELS = ['Your Information', 'Upload Documents', 'Review & Submit']
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024
const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png']
const DOCUMENT_REQUIREMENT_GROUPS: DocumentRequirementGroup[] = [
  {
    title: 'Personal Information',
    requirements: [
      { name: 'Resume', category: 'Identity' },
      { name: '2x2 ID Picture', category: 'Identity' },
      { name: 'Valid Government IDs', category: 'Identity' },
    ],
  },
  {
    title: 'Educational Requirements',
    requirements: [
      { name: 'Diploma', category: 'Education' },
      { name: 'Transcript of Records', category: 'Education', optional: true },
      { name: 'TESDA Certificate (if applicable)', category: 'Education', optional: true },
    ],
  },
  {
    title: 'Government Requirements',
    requirements: [
      { name: 'SSS E-1 Form', category: 'Government' },
      { name: 'PhilHealth MDR', category: 'Government' },
      { name: 'Pag-IBIG MDF', category: 'Government' },
      { name: 'TIN ID (if available)', category: 'Government', optional: true },
    ],
  },
  {
    title: 'Legal Requirements',
    requirements: [
      { name: 'NBI Clearance', category: 'Clearance' },
      { name: 'Police Clearance', category: 'Clearance' },
      { name: 'Barangay Clearance', category: 'Clearance' },
      { name: 'Cedula', category: 'Government' },
    ],
  },
  {
    title: 'Other Requirements',
    requirements: [
      { name: 'Medical Certificate', category: 'Clearance' },
      { name: 'Drug Test Result', category: 'Clearance' },
      { name: 'Birth Certificate (PSA)', category: 'Identity' },
      { name: 'Marriage Certificate (if applicable)', category: 'Identity', optional: true },
    ],
  },
]

const APPLICATION_STATUS_PRESENTATION: Record<NonNullable<ApplicantProfile['application']>['status'], { label: string; message: string }> = {
  Pending: { label: 'Under review', message: 'TMJ HR is reviewing your application.' },
  Approved: { label: 'Approved', message: 'Your application has been approved.' },
  Rejected: { label: 'Not approved', message: 'Your application was not approved.' },
  Hired: { label: 'Hired', message: 'You have been hired.' },
}

const GROUP_STATUS_PRESENTATION: Record<GroupStatus, { label: string; icon: string }> = {
  rejected: { label: 'Action needed', icon: '/images/applicant-review-6636/reject-document.svg' },
  verified: { label: 'Verified', icon: '/images/applicant-review-6636/done.svg' },
  uploaded: { label: 'Uploaded', icon: '/images/applicant-form-1844/uploaded.svg' },
  missing: { label: 'Not uploaded', icon: '/images/applicant-form-1844/file.svg' },
}

export default function ApplicantApplicationForm({ user, onLogout }: ApplicantApplicationFormProps) {
  const {
    currentStep,
    setCurrentStep,
    isSubmitting,
    setIsSubmitting,
    submitResult,
    setSubmitResult,
    profile,
    setProfile,
    personalForm,
    legalForm,
    educationEntries,
    employmentEntries,
    documents,
    addEmployment,
    removeEmployment,
    updateEducation,
    updateEmployment,
    addDocument,
    getFormData,
  } = useApplicationForm()
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [stepError, setStepError] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [activeRequirement, setActiveRequirement] = useState<DocumentRequirement | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [applicationComplete, setApplicationComplete] = useState(false)
  const [hasCertifiedApplication, setHasCertifiedApplication] = useState(false)
  const [myDocuments, setMyDocuments] = useState<MyApplicationDocument[] | null>(null)
  const [myDocumentsError, setMyDocumentsError] = useState('')
  const [myApplication, setMyApplication] = useState<ApplicantProfile['application']>(null)
  const [replacingId, setReplacingId] = useState<string | null>(null)
  const [replaceMessage, setReplaceMessage] = useState<{ id: string; text: string; ok: boolean } | null>(null)

  // Draft flow (approved to draft 2026-11-30): upload to private B2, then swap the rejected version.
  const replaceDocument = async (documentId: string, documentName: string, file: File | undefined) => {
    if (!file) return
    const hasAllowedExtension = /\.(pdf|jpe?g|png)$/i.test(file.name)
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type) && !hasAllowedExtension) {
      return setReplaceMessage({ id: documentId, text: 'Choose a PDF, JPG, or PNG file.', ok: false })
    }
    if (file.size > MAX_DOCUMENT_SIZE) return setReplaceMessage({ id: documentId, text: 'The file must be 10MB or smaller.', ok: false })
    setReplacingId(documentId)
    setReplaceMessage(null)
    try {
      const uploaded = await uploadFile(file, documentName)
      await replaceRejectedDocument(documentId, uploaded.fileAssetId)
      setMyDocuments(await fetchMyDocuments())
      setReplaceMessage({ id: documentId, text: documentName + ' was re-uploaded and is waiting for review.', ok: true })
    } catch (error) {
      setReplaceMessage({ id: documentId, text: error instanceof Error ? error.message : 'Re-upload failed.', ok: false })
    } finally {
      setReplacingId(null)
    }
  }

  useEffect(() => {
    if (!applicationComplete) return
    let active = true
    fetchMyDocuments()
      .then((documents) => { if (active) setMyDocuments(documents) })
      .catch(() => { if (active) setMyDocumentsError('Your document status could not be loaded. Please refresh the page.') })
    // Re-read so a just-submitted application shows its server-side status.
    fetchMyProfile()
      .then((applicantProfile) => { if (active) setMyApplication(applicantProfile?.application ?? null) })
      .catch(() => { /* the status card stays hidden; document status still loads */ })
    return () => { active = false }
  }, [applicationComplete])

  useEffect(() => {
    let active = true
    fetchMyProfile()
      .then((applicantProfile) => {
        if (!active) return
        if (!applicantProfile) {
          setProfileError('Your Applicant profile could not be loaded. Please sign out and try again.')
          return
        }
        setProfile({
          first_name: applicantProfile.first_name,
          middle_name: applicantProfile.middle_name ?? '',
          last_name: applicantProfile.last_name,
        })
        if (applicantProfile.applicant_id) setApplicationComplete(true)
      })
      .catch(() => {
        if (active) setProfileError('Your Applicant profile could not be loaded. Please try again.')
      })
      .finally(() => {
        if (active) setProfileLoading(false)
      })

    return () => {
      active = false
    }
  }, [setProfile])

  const fullName = [profile.first_name, profile.middle_name, profile.last_name]
    .filter(Boolean)
    .join(' ')
  const portalFirstName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (profile.first_name || 'Applicant')
  const personalErrors = personalForm.formState.errors
  const activeDocument = activeRequirement
    ? documents.find((document) => document.document_name === activeRequirement.name) ?? null
    : null
  const missingRequiredDocuments = DOCUMENT_REQUIREMENT_GROUPS
    .flatMap((group) => group.requirements)
    .filter((requirement) => !requirement.optional)
    .filter((requirement) => !documents.some((document) => document.document_name === requirement.name))
  const requiredDocumentsComplete = missingRequiredDocuments.length === 0
  const reviewDetails = personalForm.getValues()
  const collegeEducation = educationEntries.find((entry) => entry.level === 'College')
  const highSchoolEducation = educationEntries.find((entry) => entry.level === 'Senior High School')
  const birthDateParts = reviewDetails.birth_date?.split('-')
  const formattedBirthDate = birthDateParts?.length === 3
    ? `${birthDateParts[1]} / ${birthDateParts[2]} / ${birthDateParts[0]}`
    : '—'

  const continueFromInformation = personalForm.handleSubmit(() => {
    setStepError('')
    if (!educationEntries.some((entry) => entry.school?.trim())) {
      setStepError('Add at least one school before continuing.')
      return
    }
    if (employmentEntries.some((entry) => !entry.company_name.trim())) {
      setStepError('Complete or remove every Employment History entry before continuing.')
      return
    }
    setCurrentStep(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  })

  const handleDocumentUpload = async () => {
    if (!selectedFile || !activeRequirement) {
      setUploadError('Choose a document to upload.')
      return
    }
    setIsUploading(true)
    setUploadError('')
    try {
      const uploaded = await uploadFile(selectedFile, activeRequirement.name)
      addDocument({
        category: activeRequirement.category,
        document_name: activeRequirement.name,
        original_filename: selectedFile.name,
        file_type: selectedFile.type || null,
        file_size: selectedFile.size,
        file_asset_id: uploaded.fileAssetId,
      })
      setSelectedFile(null)
      setActiveRequirement(null)
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Document upload failed.')
    } finally {
      setIsUploading(false)
    }
  }

  const openDocumentUpload = (requirement: DocumentRequirement) => {
    setActiveRequirement(requirement)
    setSelectedFile(null)
    setUploadError('')
  }

  const closeDocumentUpload = () => {
    if (isUploading) return
    setActiveRequirement(null)
    setSelectedFile(null)
    setUploadError('')
  }

  const selectDocumentFile = (file: File) => {
    const hasAllowedExtension = /\.(pdf|jpe?g|png)$/i.test(file.name)
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type) && !hasAllowedExtension) {
      setUploadError('Choose a PDF, JPG, or PNG file.')
      return
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      setUploadError('The file must be 10MB or smaller.')
      return
    }
    setUploadError('')
    setSelectedFile(file)
  }

  const removeActiveDocument = () => {
    setSelectedFile(null)
    setUploadError('')
  }

  const handleApplicationSubmit = async () => {
    setIsSubmitting(true)
    setSubmitResult(null)
    try {
      const result = await submitApplication(getFormData())
      setSubmitResult({
        success: true,
        message: result.message,
        application_no: result.application_no,
      })
    } catch (error) {
      setSubmitResult({
        success: false,
        message: error instanceof Error ? error.message : 'Application submission failed.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (profileLoading) {
    return (
      <main className="applicant-portal applicant-portal--center" aria-busy="true">
        <p role="status">Loading your application…</p>
      </main>
    )
  }

  if (applicationComplete) {
    return (
      <main className="applicant-status-portal">
        <header className="applicant-status-portal__topbar">
          <div className="applicant-status-portal__brand">
            <img src="/images/applicant-portal-7794/logo.png" width="60" height="60" alt="" />
            <span>TMJ Manpower<span className="applicant-status-portal__brand-suffix"> Services</span></span>
          </div>
          <NotificationBell variant="topbar" />
          <button type="button" className="applicant-status-portal__logout" onClick={onLogout} autoFocus>Log Out</button>
        </header>
        <section className="applicant-status-portal__content" aria-labelledby="applicant-status-title">
          <header className="applicant-status-portal__greeting">
            <h1 id="applicant-status-title">Hi, {portalFirstName} <span aria-hidden="true">👋</span></h1>
            <p>Track the status of your application here</p>
          </header>
          {myApplication && (
            <section className={`applicant-status-card applicant-application-status applicant-application-status--${myApplication.status.toLowerCase()}`} aria-labelledby="application-status-title">
              <div className="applicant-status-card__row">
                <h2 id="application-status-title">Application Status</h2>
                <span className="applicant-application-status__badge">{APPLICATION_STATUS_PRESENTATION[myApplication.status].label}</span>
              </div>
              <p className="applicant-application-status__meta">Application No. {myApplication.application_no}</p>
              <p className="applicant-application-status__message">{APPLICATION_STATUS_PRESENTATION[myApplication.status].message}</p>
              {myApplication.remarks && <p className="applicant-application-status__remarks"><strong>Reason:</strong> {myApplication.remarks}</p>}
            </section>
          )}
          <section className="applicant-status-card" aria-labelledby="document-status-title">
            <h2 id="document-status-title">Document Status</h2>
            {myDocumentsError && <p role="alert" className="applicant-status-card__message">{myDocumentsError}</p>}
            {/* Card-level so a successful re-upload stays visible after its group leaves "Action needed". */}
            {replaceMessage && (
              <p role={replaceMessage.ok ? 'status' : 'alert'} className="applicant-status-card__message">{replaceMessage.text}</p>
            )}
            {!myDocumentsError && myDocuments === null && <p role="status" className="applicant-status-card__message">Loading document status…</p>}
            {myDocuments && (
              <ul>
                {DOCUMENT_REQUIREMENT_GROUPS.map((group) => {
                  const { status, rejected } = summarizeDocumentGroup(group.requirements.map((requirement) => requirement.name), myDocuments)
                  const presentation = GROUP_STATUS_PRESENTATION[status]
                  return (
                    <li key={group.title} className={`applicant-status-card__group applicant-status-card__group--${status}`}>
                      <div className="applicant-status-card__row">
                        <span className="applicant-status-card__name">{group.title}</span>
                        <span className={`applicant-upload-status applicant-upload-status--${status}`}>
                          <img src={presentation.icon} width="16" height="16" alt="" />
                          {presentation.label}
                        </span>
                      </div>
                      {rejected.length > 0 && (
                        <ul className="applicant-status-card__rejections" aria-label={`${group.title} rejected documents`}>
                          {rejected.map((document) => (
                            <li key={document.id}>
                              <strong>{document.document_name}</strong>
                              <span>{document.rejection_reason}</span>
                              {myApplication?.status === 'Pending' ? (
                                <label className="applicant-status-card__reupload">
                                  {replacingId === document.id ? 'Uploading…' : 'Upload replacement'}
                                  <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                    disabled={replacingId !== null}
                                    aria-label={`Upload replacement for ${document.document_name}`}
                                    onChange={(event) => { void replaceDocument(document.id, document.document_name, event.target.files?.[0]); event.target.value = '' }}
                                  />
                                </label>
                              ) : (
                                <span className="applicant-status-card__note">Re-upload is available while the application is under review.</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </section>
      </main>
    )
  }

  return (
    <main className={`applicant-portal applicant-portal--step-${currentStep + 1}`}>
      <div className="applicant-portal__content">
        <div className="applicant-portal__topbar">
          {currentStep < 3 && (
            <div className={`applicant-mobile-stepper applicant-mobile-stepper--step-${currentStep + 1}`}>
              <div className="applicant-mobile-stepper__top" aria-hidden="true">
                <span>Step {currentStep + 1} of {STEP_LABELS.length}</span>
                <span>{STEP_LABELS[currentStep]}</span>
              </div>
              <div
                className="applicant-mobile-stepper__track"
                role="progressbar"
                aria-label="Application progress"
                aria-valuemin={1}
                aria-valuemax={3}
                aria-valuenow={currentStep + 1}
                aria-valuetext={`Step ${currentStep + 1} of ${STEP_LABELS.length}: ${STEP_LABELS[currentStep]}`}
              >
                <span className="applicant-mobile-stepper__fill" />
              </div>
            </div>
          )}
          <ol className="applicant-stepper" aria-label="Application progress">
            {STEP_LABELS.map((label, index) => (
              <li
                key={label}
                className={`applicant-stepper__item${index === currentStep ? ' is-current' : ''}${index < currentStep ? ' is-complete' : ''}`}
                aria-current={index === currentStep ? 'step' : undefined}
              >
                <span className="applicant-stepper__circle">
                  {index < currentStep
                    ? <img src="/images/applicant-form-1844/step-complete.svg" width="16" height="16" alt="" />
                    : index + 1}
                </span>
                <span className="applicant-stepper__label">{label}</span>
                {index < STEP_LABELS.length - 1 && <span className="applicant-stepper__connector" aria-hidden="true" />}
              </li>
            ))}
          </ol>
          <NotificationBell variant="topbar" />
          <button type="button" className="applicant-signout" onClick={onLogout}>Sign out</button>
        </div>

        {profileError && <AlertBanner variant="error" message={profileError} />}

        {currentStep === 0 && (
          <form onSubmit={continueFromInformation} noValidate>
            <header className="applicant-page-header">
              <h1>Step 1: Your Information</h1>
              <p>Fill in your personal details</p>
            </header>

            <section className="applicant-form-section" aria-labelledby="complete-profile-heading">
              <h2 id="complete-profile-heading">Complete Your Profile</h2>
              <p className="applicant-form-section__description">We'll use these details for your ID and dispatch documents</p>

              <div className="applicant-form-card">
                <h3>Personal Details</h3>
                <div className="applicant-field-grid">
                  <div className="applicant-field">
                    <label htmlFor="applicant-full-name">Full Name</label>
                    <input id="applicant-full-name" value={fullName} placeholder="Juan Dela Cruz" readOnly aria-readonly="true" />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-birth-date">Date of Birth</label>
                    <input
                      id="applicant-birth-date"
                      type="date"
                      required
                      aria-invalid={Boolean(personalErrors.birth_date)}
                      aria-describedby={personalErrors.birth_date ? 'applicant-birth-date-error' : undefined}
                      {...personalForm.register('birth_date')}
                    />
                    {personalErrors.birth_date && <p className="applicant-field__error" id="applicant-birth-date-error">{personalErrors.birth_date.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-contact-number">Contact Number</label>
                    <input
                      id="applicant-contact-number"
                      inputMode="tel"
                      placeholder="09XX XXX XXXX"
                      required
                      aria-invalid={Boolean(personalErrors.contact_number)}
                      aria-describedby={personalErrors.contact_number ? 'applicant-contact-number-error' : undefined}
                      {...personalForm.register('contact_number')}
                    />
                    {personalErrors.contact_number && <p className="applicant-field__error" id="applicant-contact-number-error">{personalErrors.contact_number.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-civil-status">Civil Status</label>
                    <select
                      id="applicant-civil-status"
                      required
                      aria-invalid={Boolean(personalErrors.civil_status)}
                      aria-describedby={personalErrors.civil_status ? 'applicant-civil-status-error' : undefined}
                      {...personalForm.register('civil_status')}
                    >
                      <option value="">Select</option>
                      <option>Single</option>
                      <option>Married</option>
                      <option>Widowed</option>
                      <option>Separated</option>
                    </select>
                    {personalErrors.civil_status && <p className="applicant-field__error" id="applicant-civil-status-error">{personalErrors.civil_status.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-email">Email Address</label>
                    <input id="applicant-email" type="email" value={user.email ?? ''} placeholder="you@email.com" readOnly aria-readonly="true" />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-birth-place">Place of Birth</label>
                    <input
                      id="applicant-birth-place"
                      placeholder="City, Province"
                      required
                      aria-invalid={Boolean(personalErrors.birth_place)}
                      aria-describedby={personalErrors.birth_place ? 'applicant-birth-place-error' : undefined}
                      {...personalForm.register('birth_place')}
                    />
                    {personalErrors.birth_place && <p className="applicant-field__error" id="applicant-birth-place-error">{personalErrors.birth_place.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-gender">Gender</label>
                    <select
                      id="applicant-gender"
                      required
                      aria-invalid={Boolean(personalErrors.gender)}
                      aria-describedby={personalErrors.gender ? 'applicant-gender-error' : undefined}
                      {...personalForm.register('gender')}
                    >
                      <option value="">Select</option>
                      <option>Female</option>
                      <option>Male</option>
                      <option>Prefer not to say</option>
                    </select>
                    {personalErrors.gender && <p className="applicant-field__error" id="applicant-gender-error">{personalErrors.gender.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-nationality">Nationality</label>
                    <input
                      id="applicant-nationality"
                      placeholder="Filipino"
                      required
                      aria-invalid={Boolean(personalErrors.citizenship)}
                      aria-describedby={personalErrors.citizenship ? 'applicant-nationality-error' : undefined}
                      {...personalForm.register('citizenship')}
                    />
                    {personalErrors.citizenship && <p className="applicant-field__error" id="applicant-nationality-error">{personalErrors.citizenship.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-religion">Religion</label>
                    <input id="applicant-religion" placeholder="Enter religion" {...personalForm.register('religion')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-blood-type">Blood Type</label>
                    <input
                      id="applicant-blood-type"
                      placeholder="e.g. O+"
                      maxLength={10}
                      aria-invalid={Boolean(personalErrors.blood_type)}
                      aria-describedby={personalErrors.blood_type ? 'applicant-blood-type-error' : undefined}
                      {...personalForm.register('blood_type')}
                    />
                    {personalErrors.blood_type && <p className="applicant-field__error" id="applicant-blood-type-error">{personalErrors.blood_type.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-height">Height (cm)</label>
                    <input
                      id="applicant-height"
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="e.g. 170"
                      {...personalForm.register('height', { setValueAs: (value) => value === '' ? null : Number(value) })}
                    />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-weight">Weight (kg)</label>
                    <input
                      id="applicant-weight"
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="e.g. 65"
                      {...personalForm.register('weight', { setValueAs: (value) => value === '' ? null : Number(value) })}
                    />
                  </div>
                  <div className="applicant-field applicant-field--full">
                    <label htmlFor="applicant-address">Home Address</label>
                    <input
                      id="applicant-address"
                      placeholder="House no., Street, Barangay, City"
                      required
                      aria-invalid={Boolean(personalErrors.address)}
                      aria-describedby={personalErrors.address ? 'applicant-address-error' : undefined}
                      {...personalForm.register('address')}
                    />
                    {personalErrors.address && <p className="applicant-field__error" id="applicant-address-error">{personalErrors.address.message}</p>}
                  </div>
                  <div className="applicant-field applicant-field--full">
                    <label htmlFor="applicant-languages">Languages Spoken</label>
                    <input id="applicant-languages" placeholder="e.g. Filipino, English" {...personalForm.register('language')} />
                  </div>
                </div>
              </div>

              <div className="applicant-form-card">
                <h3>Family Background</h3>
                <div className="applicant-field-grid">
                  <div className="applicant-field">
                    <label htmlFor="applicant-father-name">Father's Name</label>
                    <input id="applicant-father-name" placeholder="Full name" required aria-invalid={Boolean(personalErrors.father_name)} aria-describedby={personalErrors.father_name ? 'applicant-father-name-error' : undefined} {...personalForm.register('father_name')} />
                    {personalErrors.father_name && <p className="applicant-field__error" id="applicant-father-name-error">{personalErrors.father_name.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-mother-name">Mother's Name</label>
                    <input id="applicant-mother-name" placeholder="Full name" required aria-invalid={Boolean(personalErrors.mother_name)} aria-describedby={personalErrors.mother_name ? 'applicant-mother-name-error' : undefined} {...personalForm.register('mother_name')} />
                    {personalErrors.mother_name && <p className="applicant-field__error" id="applicant-mother-name-error">{personalErrors.mother_name.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-father-occupation">Father's Occupation</label>
                    <input id="applicant-father-occupation" placeholder="Occupation" {...personalForm.register('father_occupation')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-mother-occupation">Mother's Occupation</label>
                    <input id="applicant-mother-occupation" placeholder="Occupation" {...personalForm.register('mother_occupation')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-spouse-name">Spouse's Name</label>
                    <input id="applicant-spouse-name" placeholder="Full name (if married)" {...personalForm.register('spouse_name')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-spouse-occupation">Spouse's Occupation</label>
                    <input id="applicant-spouse-occupation" placeholder="Occupation" {...personalForm.register('spouse_occupation')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-children">Number of Children</label>
                    <input id="applicant-children" type="number" min="0" {...personalForm.register('number_of_children', { valueAsNumber: true })} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-spouse-birth-date">Spouse's Date of Birth</label>
                    <input id="applicant-spouse-birth-date" type="date" {...personalForm.register('spouse_birthdate')} />
                  </div>
                  <div className="applicant-field applicant-field--full">
                    <label htmlFor="applicant-spouse-birth-place">Spouse's Place of Birth</label>
                    <input id="applicant-spouse-birth-place" placeholder="City, Province" {...personalForm.register('spouse_birthplace')} />
                  </div>
                </div>
              </div>

              <div className="applicant-form-card">
                <h3>Education History</h3>
                <div className="applicant-field-grid">
                  <div className="applicant-field">
                    <label htmlFor="applicant-college">College</label>
                    <input id="applicant-college" placeholder="School name" value={educationEntries[0]?.school ?? ''} onChange={(event) => updateEducation(0, 'school', event.target.value)} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-college-graduate">Did You Graduate</label>
                    <select id="applicant-college-graduate" value={educationEntries[0]?.graduated ? 'yes' : 'no'} onChange={(event) => updateEducation(0, 'graduated', event.target.value === 'yes')}>
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-course">Course / Degree</label>
                    <input id="applicant-course" placeholder="e.g. BS Information Technology" value={educationEntries[0]?.course ?? ''} onChange={(event) => updateEducation(0, 'course', event.target.value)} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-college-year">Year Graduated</label>
                    <input id="applicant-college-year" type="number" inputMode="numeric" placeholder="YYYY" min="1900" max="2100" value={educationEntries[0]?.to_year ?? ''} onChange={(event) => updateEducation(0, 'to_year', event.target.value ? Number(event.target.value) : null)} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-high-school">High School</label>
                    <input id="applicant-high-school" placeholder="School name" value={educationEntries[1]?.school ?? ''} onChange={(event) => updateEducation(1, 'school', event.target.value)} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-high-school-year">High School Year Graduated</label>
                    <input id="applicant-high-school-year" type="number" inputMode="numeric" placeholder="YYYY" min="1900" max="2100" value={educationEntries[1]?.to_year ?? ''} onChange={(event) => updateEducation(1, 'to_year', event.target.value ? Number(event.target.value) : null)} />
                  </div>
                  <div className="applicant-field applicant-field--full">
                    <label htmlFor="applicant-trainings">Other Trainings / Certifications</label>
                    <textarea id="applicant-trainings" rows={3} maxLength={2000} placeholder="List any relevant trainings" {...personalForm.register('other_trainings_certifications')} />
                  </div>
                </div>
              </div>

              <div className="applicant-form-card">
                <h3>Emergency Contact</h3>
                <div className="applicant-field-grid">
                  <div className="applicant-field">
                    <label htmlFor="applicant-emergency-name">Contact Person</label>
                    <input id="applicant-emergency-name" placeholder="Full name" required aria-invalid={Boolean(personalErrors.emergency_contact)} aria-describedby={personalErrors.emergency_contact ? 'applicant-emergency-name-error' : undefined} {...personalForm.register('emergency_contact')} />
                    {personalErrors.emergency_contact && <p className="applicant-field__error" id="applicant-emergency-name-error">{personalErrors.emergency_contact.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-emergency-number">Contact Number</label>
                    <input id="applicant-emergency-number" inputMode="tel" placeholder="09XX XXX XXXX" required aria-invalid={Boolean(personalErrors.emergency_contact_number)} aria-describedby={personalErrors.emergency_contact_number ? 'applicant-emergency-number-error' : undefined} {...personalForm.register('emergency_contact_number')} />
                    {personalErrors.emergency_contact_number && <p className="applicant-field__error" id="applicant-emergency-number-error">{personalErrors.emergency_contact_number.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-emergency-relationship">Relationship</label>
                    <input id="applicant-emergency-relationship" placeholder="e.g. Parent, Sibling" required aria-invalid={Boolean(personalErrors.emergency_contact_relationship)} aria-describedby={personalErrors.emergency_contact_relationship ? 'applicant-emergency-relationship-error' : undefined} {...personalForm.register('emergency_contact_relationship')} />
                    {personalErrors.emergency_contact_relationship && <p className="applicant-field__error" id="applicant-emergency-relationship-error">{personalErrors.emergency_contact_relationship.message}</p>}
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-emergency-address">Home Address</label>
                    <input id="applicant-emergency-address" placeholder="House no., Street, Barangay, City" required aria-invalid={Boolean(personalErrors.emergency_contact_address)} aria-describedby={personalErrors.emergency_contact_address ? 'applicant-emergency-address-error' : undefined} {...personalForm.register('emergency_contact_address')} />
                    {personalErrors.emergency_contact_address && <p className="applicant-field__error" id="applicant-emergency-address-error">{personalErrors.emergency_contact_address.message}</p>}
                  </div>
                </div>
              </div>

              <div className="applicant-form-card">
                <h3>Legal Information</h3>
                <p className="applicant-card-description">Enter available government identification numbers. Leave a field blank if it has not been issued yet.</p>
                <div className="applicant-field-grid">
                  <div className="applicant-field">
                    <label htmlFor="applicant-sss">SSS Number</label>
                    <input id="applicant-sss" placeholder="SSS number" {...legalForm.register('sss_number')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-pagibig">Pag-IBIG Number</label>
                    <input id="applicant-pagibig" placeholder="Pag-IBIG number" {...legalForm.register('pagibig_number')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-philhealth">PhilHealth Number</label>
                    <input id="applicant-philhealth" placeholder="PhilHealth number" {...legalForm.register('philhealth_number')} />
                  </div>
                  <div className="applicant-field">
                    <label htmlFor="applicant-tin">TIN Number</label>
                    <input id="applicant-tin" placeholder="TIN number" {...legalForm.register('tin_number')} />
                  </div>
                </div>
              </div>

              <div className="applicant-form-card">
                <div className="applicant-card-heading-row">
                  <div>
                    <h3>Employment History</h3>
                    <p className="applicant-card-description">Add previous employment when applicable.</p>
                  </div>
                  <button type="button" className="applicant-link-button" onClick={addEmployment}>Add employment</button>
                </div>
                {employmentEntries.length === 0 ? (
                  <p className="applicant-empty-state">No previous employment added.</p>
                ) : (
                  employmentEntries.map((entry, index) => (
                    <fieldset className="applicant-employment-entry" key={`employment-${index}`}>
                      <legend>Employment {index + 1}</legend>
                      <div className="applicant-field-grid">
                        <div className="applicant-field">
                          <label htmlFor={`applicant-company-${index}`}>Company Name</label>
                          <input id={`applicant-company-${index}`} value={entry.company_name} onChange={(event) => updateEmployment(index, 'company_name', event.target.value)} />
                        </div>
                        <div className="applicant-field">
                          <label htmlFor={`applicant-start-date-${index}`}>Start Date</label>
                          <input id={`applicant-start-date-${index}`} type="date" value={entry.start_date ?? ''} onChange={(event) => updateEmployment(index, 'start_date', event.target.value || null)} />
                        </div>
                        <div className="applicant-field">
                          <label htmlFor={`applicant-end-date-${index}`}>End Date</label>
                          <input id={`applicant-end-date-${index}`} type="date" value={entry.end_date ?? ''} onChange={(event) => updateEmployment(index, 'end_date', event.target.value || null)} />
                        </div>
                        <div className="applicant-field">
                          <label htmlFor={`applicant-leaving-${index}`}>Reason for Leaving</label>
                          <input id={`applicant-leaving-${index}`} value={entry.reason_for_leaving ?? ''} onChange={(event) => updateEmployment(index, 'reason_for_leaving', event.target.value)} />
                        </div>
                      </div>
                      <button type="button" className="applicant-remove-button" onClick={() => removeEmployment(index)}>Remove employment</button>
                    </fieldset>
                  ))
                )}
              </div>
            </section>

            {stepError && <p className="applicant-form-error" role="alert">{stepError}</p>}
            <div className="applicant-form-actions applicant-form-actions--end">
              <button type="submit" className="applicant-primary-button" disabled={Boolean(profileError)}>Next</button>
            </div>
          </form>
        )}

        {currentStep === 1 && (
          <section className="applicant-upload-step" aria-labelledby="upload-documents-heading">
            <header className="applicant-page-header">
              <h1 id="upload-documents-heading">Step 2: Upload Documents</h1>
              <p>Upload the required documents to complete your application</p>
            </header>
            <div className="applicant-upload-step__section">
              <h2>Upload Required Documents</h2>
              {DOCUMENT_REQUIREMENT_GROUPS.map((group) => (
                <section className="applicant-requirement-card" key={group.title} aria-labelledby={`requirement-${group.title.replace(/\s+/g, '-').toLowerCase()}`}>
                  <h3 id={`requirement-${group.title.replace(/\s+/g, '-').toLowerCase()}`}>{group.title}</h3>
                  <ul>
                    {group.requirements.map((requirement) => {
                      const uploaded = documents.some((document) => document.document_name === requirement.name)
                      return (
                        <li key={requirement.name}>
                          <span className="applicant-requirement-card__name">{requirement.name}</span>
                          <span className="applicant-requirement-card__actions">
                            {uploaded && (
                              <span className="applicant-upload-status">
                                <img src="/images/applicant-form-1844/uploaded.svg" width="16" height="16" alt="" />
                                Uploaded
                              </span>
                            )}
                            <button type="button" onClick={() => openDocumentUpload(requirement)} aria-label={`Upload ${requirement.name}`}>
                              <img src="/images/applicant-form-1844/upload-row.svg" width="16" height="16" alt="" />
                              Upload
                            </button>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
              {!requiredDocumentsComplete && (
                <p className="applicant-field-help" id="documents-required-help">
                  Upload all required documents to continue. {missingRequiredDocuments.length} remaining.
                </p>
              )}
            </div>
            <div className="applicant-form-actions applicant-upload-step__actions">
              <button type="button" className="applicant-upload-step__back" onClick={() => setCurrentStep(0)}>Back</button>
              <button type="button" className="applicant-primary-button" disabled={!requiredDocumentsComplete || isUploading} aria-describedby={!requiredDocumentsComplete ? 'documents-required-help' : undefined} onClick={() => { setCurrentStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Next</button>
            </div>
          </section>
        )}

        {currentStep === 2 && (
          <section className="applicant-review-step" aria-labelledby="review-submit-heading">
            <header className="applicant-page-header">
              <h1 id="review-submit-heading">Review Your Application</h1>
              <p>Make sure everything looks right before you submit</p>
            </header>
            <section className="applicant-review-card" aria-labelledby="review-documents-heading">
              <div className="applicant-review-card__heading">
                <h2 id="review-documents-heading">Documents Uploaded</h2>
                <button
                  type="button"
                  className="applicant-review-edit"
                  aria-label="Edit uploaded documents"
                  onClick={() => {
                    setHasCertifiedApplication(false)
                    setCurrentStep(1)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  Edit
                </button>
              </div>
              <div className="applicant-review-documents">
                {DOCUMENT_REQUIREMENT_GROUPS.map((group) => {
                  const groupDocuments = documents.filter((document) => group.requirements.some((requirement) => requirement.name === document.document_name))
                  return (
                    <div className="applicant-review-document" key={group.title}>
                      <div>
                        <h3>{group.title}</h3>
                        <p>{groupDocuments.map((document) => document.original_filename).join(', ') || 'No document uploaded'}</p>
                      </div>
                      <span className="applicant-upload-status">
                        <img src="/images/applicant-form-1844/uploaded.svg" width="16" height="16" alt="" />
                        Uploaded
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="applicant-review-card applicant-review-profile" aria-labelledby="review-profile-heading">
              <div className="applicant-review-card__heading">
                <h2 id="review-profile-heading">Profile Details</h2>
                <button
                  type="button"
                  className="applicant-review-edit"
                  aria-label="Edit profile details"
                  onClick={() => {
                    setHasCertifiedApplication(false)
                    setCurrentStep(0)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  Edit
                </button>
              </div>
              <section className="applicant-review-profile__section" aria-labelledby="review-personal-details">
                <h3 id="review-personal-details">Personal Details</h3>
                <dl className="applicant-review-detail-grid applicant-review-detail-grid--desktop">
                  <div><dt>Full Name</dt><dd>{fullName || '—'}</dd></div>
                  <div><dt>Date of Birth</dt><dd>{formattedBirthDate}</dd></div>
                </dl>
                <dl className="applicant-review-detail-list">
                  <div><dt>Full Name:</dt><dd>{fullName || '—'}</dd></div>
                  <div><dt>Date of Birth:</dt><dd>{formattedBirthDate}</dd></div>
                  <div><dt>Contact Number:</dt><dd>{reviewDetails.contact_number || '—'}</dd></div>
                  <div><dt>Civil Status:</dt><dd>{reviewDetails.civil_status || '—'}</dd></div>
                  <div><dt>Email Address:</dt><dd>{user.email || '—'}</dd></div>
                  <div><dt>Place of Birth:</dt><dd>{reviewDetails.birth_place || '—'}</dd></div>
                  <div><dt>Gender:</dt><dd>{reviewDetails.gender || '—'}</dd></div>
                  <div><dt>Nationality:</dt><dd>{reviewDetails.citizenship || '—'}</dd></div>
                  <div><dt>Religion:</dt><dd>{reviewDetails.religion || '—'}</dd></div>
                  <div><dt>Blood Type:</dt><dd>{reviewDetails.blood_type || '—'}</dd></div>
                  <div><dt>Height:</dt><dd>{Number(reviewDetails.height) > 0 ? `${reviewDetails.height} cm` : '—'}</dd></div>
                  <div><dt>Weight:</dt><dd>{Number(reviewDetails.weight) > 0 ? `${reviewDetails.weight} kg` : '—'}</dd></div>
                  <div><dt>Home Address:</dt><dd>{reviewDetails.address || '—'}</dd></div>
                  <div><dt>Languages Spoken:</dt><dd>{reviewDetails.language || '—'}</dd></div>
                </dl>
              </section>
              <section className="applicant-review-profile__section" aria-labelledby="review-family-background">
                <h3 id="review-family-background">Family Background</h3>
                <dl className="applicant-review-detail-grid applicant-review-detail-grid--desktop">
                  <div><dt>Father&apos;s Name</dt><dd>{reviewDetails.father_name || '—'}</dd></div>
                  <div><dt>Mother&apos;s Name</dt><dd>{reviewDetails.mother_name || '—'}</dd></div>
                </dl>
                <dl className="applicant-review-detail-list">
                  <div><dt>Father&apos;s Name:</dt><dd>{reviewDetails.father_name || '—'}</dd></div>
                  <div><dt>Mother&apos;s Name:</dt><dd>{reviewDetails.mother_name || '—'}</dd></div>
                  <div><dt>Father&apos;s Occupation:</dt><dd>{reviewDetails.father_occupation || '—'}</dd></div>
                  <div><dt>Mother&apos;s Occupation:</dt><dd>{reviewDetails.mother_occupation || '—'}</dd></div>
                  <div><dt>Spouse&apos;s Name:</dt><dd>{reviewDetails.spouse_name || '—'}</dd></div>
                  <div><dt>Number of Children:</dt><dd>{reviewDetails.number_of_children ?? '—'}</dd></div>
                </dl>
              </section>
              <section className="applicant-review-profile__section" aria-labelledby="review-education-history">
                <h3 id="review-education-history">Education History</h3>
                <dl className="applicant-review-detail-grid applicant-review-detail-grid--desktop">
                  <div><dt>College</dt><dd>{collegeEducation?.school || '—'}</dd></div>
                  <div><dt>Course / Degree</dt><dd>{collegeEducation?.course || '—'}</dd></div>
                </dl>
                <dl className="applicant-review-detail-list">
                  <div><dt>College:</dt><dd>{collegeEducation?.school || '—'}</dd></div>
                  <div><dt>Course / Degree:</dt><dd>{collegeEducation?.course || '—'}</dd></div>
                  <div><dt>Year Graduated:</dt><dd>{collegeEducation?.to_year ?? '—'}</dd></div>
                  <div><dt>Did You Graduate:</dt><dd>{collegeEducation ? (collegeEducation.graduated ? 'Yes' : 'No') : '—'}</dd></div>
                  <div><dt>High School:</dt><dd>{highSchoolEducation?.school || '—'}</dd></div>
                  <div><dt>High School Year:</dt><dd>{highSchoolEducation?.to_year ?? '—'}</dd></div>
                </dl>
              </section>
              <section className="applicant-review-profile__section" aria-labelledby="review-emergency-contact">
                <h3 id="review-emergency-contact">Emergency Contact</h3>
                <dl className="applicant-review-detail-grid applicant-review-detail-grid--desktop">
                  <div><dt>Contact Person</dt><dd>{reviewDetails.emergency_contact || '—'}</dd></div>
                  <div><dt>Relationship</dt><dd>{reviewDetails.emergency_contact_relationship || '—'}</dd></div>
                </dl>
                <dl className="applicant-review-detail-list">
                  <div><dt>Contact Person:</dt><dd>{reviewDetails.emergency_contact || '—'}</dd></div>
                  <div><dt>Relationship:</dt><dd>{reviewDetails.emergency_contact_relationship || '—'}</dd></div>
                  <div><dt>Contact Number:</dt><dd>{reviewDetails.emergency_contact_number || '—'}</dd></div>
                  <div><dt>Address:</dt><dd>{reviewDetails.emergency_contact_address || '—'}</dd></div>
                </dl>
              </section>
            </section>

            <label className="applicant-review-certification">
              <input
                type="checkbox"
                checked={hasCertifiedApplication}
                onChange={(event) => setHasCertifiedApplication(event.target.checked)}
              />
              <span id="application-certification-text">I certify that all the information and documents provided are true, accurate, and complete to the best of my knowledge.</span>
            </label>
            {submitResult && !submitResult.success && <p className="applicant-form-error" role="alert">{submitResult.message}</p>}
            <div className="applicant-review-actions">
              <button
                type="button"
                className="applicant-review-back"
                onClick={() => {
                  setHasCertifiedApplication(false)
                  setCurrentStep(1)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                disabled={isSubmitting}
              >
                Back
              </button>
              <button
                type="button"
                className="applicant-primary-button applicant-review-submit"
                onClick={handleApplicationSubmit}
                disabled={!hasCertifiedApplication || isSubmitting}
                aria-describedby={!hasCertifiedApplication ? 'application-certification-text' : undefined}
              >
                {isSubmitting ? 'Submitting…' : (
                  <>
                    <span className="applicant-review-submit__desktop">Submit Application</span>
                    <span className="applicant-review-submit__mobile">Submit</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </div>

      <ApplicantDocumentUploadModal
        open={Boolean(activeRequirement)}
        requirementName={activeRequirement?.name ?? ''}
        uploadedDocument={activeDocument}
        selectedFile={selectedFile}
        isUploading={isUploading}
        error={uploadError}
        onClose={closeDocumentUpload}
        onFileSelect={selectDocumentFile}
        onFileRemove={removeActiveDocument}
        onUpload={handleDocumentUpload}
      />

      <SuccessModal
        open={Boolean(submitResult?.success)}
        onClose={() => {
          setSubmitResult(null)
          setApplicationComplete(true)
        }}
      />
    </main>
  )
}
