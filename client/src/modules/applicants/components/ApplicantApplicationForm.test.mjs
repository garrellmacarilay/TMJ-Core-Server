import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ApplicantApplicationForm.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./ApplicantApplicationForm.css', import.meta.url), 'utf8')

test('Applicant wizard implements the three Figma steps and real mutations', () => {
  assert.match(source, /Your Information.*Upload Documents.*Review & Submit/s)
  assert.match(source, /fetchMyProfile\(\)/)
  assert.match(source, /await uploadFile\(selectedFile, activeRequirement\.name\)/)
  assert.match(source, /await submitApplication\(getFormData\(\)\)/)
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
})

test('Step 2 implements the grouped Figma requirements and upload modal', () => {
  for (const label of [
    'Personal Information',
    'Educational Requirements',
    'Government Requirements',
    'Legal Requirements',
    'Other Requirements',
    'Resume',
    'TESDA Certificate (if applicable)',
    'NBI Clearance',
    'Birth Certificate (PSA)',
  ]) assert.match(source, new RegExp(label.replace(/[()]/g, '\\$&')))

  assert.match(source, /<ApplicantDocumentUploadModal/)
  assert.match(source, /aria-label=\{`Upload \$\{requirement\.name\}`\}/)
  assert.match(source, /MAX_DOCUMENT_SIZE = 10 \* 1024 \* 1024/)
  assert.match(source, /Choose a PDF, JPG, or PNG file/)
  assert.match(source, /step-complete\.svg/)
  assert.match(source, /TESDA Certificate \(if applicable\)', category: 'Education', optional: true/)
  assert.match(source, /Transcript of Records', category: 'Education', optional: true/)
  assert.match(source, /TIN ID \(if available\)', category: 'Government', optional: true/)
  assert.match(source, /Marriage Certificate \(if applicable\)', category: 'Identity', optional: true/)
  assert.match(source, /disabled=\{!requiredDocumentsComplete \|\| isUploading\}/)
  assert.match(source, /Upload all required documents to continue/)
})

test('Step 3 implements the Figma review and certification flow', () => {
  for (const label of [
    'Review Your Application',
    'Make sure everything looks right before you submit',
    'Documents Uploaded',
    'Profile Details',
    'Personal Details',
    'Family Background',
    'Education History',
    'Emergency Contact',
    'Submit Application',
  ]) assert.match(source, new RegExp(label))

  assert.match(source, /aria-label="Edit uploaded documents"/)
  assert.match(source, /aria-label="Edit profile details"/)
  assert.match(source, /I certify that all the information and documents provided are true, accurate, and complete/)
  assert.match(source, /disabled=\{!hasCertifiedApplication \|\| isSubmitting\}/)
  assert.match(source, /aria-describedby=\{!hasCertifiedApplication \? 'application-certification-text'/)
  assert.match(source, /groupDocuments\.map\(\(document\) => document\.original_filename\)/)
})

test('submitted applicants see the Figma application status portal', () => {
  for (const label of [
    'TMJ Manpower',
    'Track the status of your application here',
    'Document Status',
    'Log Out',
  ]) assert.match(source, new RegExp(label))

  assert.match(source, /\/images\/applicant-portal-7794\/logo\.png/)
  assert.match(source, /\/images\/applicant-portal-7794\/logo\.png" width="60" height="60" alt=""/)
  assert.match(source, /DOCUMENT_REQUIREMENT_GROUPS\.map/)
  assert.match(source, /applicant-form-1844\/uploaded\.svg/)
  assert.match(source, /fetchMyDocuments\(\)/)
  assert.match(source, /summarizeDocumentGroup\(/)
  assert.match(source, /\{document\.rejection_reason\}/)
  assert.match(source, /Loading document status/)
  assert.match(source, /setMyApplication\(applicantProfile\?\.application \?\? null\)/)
  assert.match(source, /Application Status/)
  for (const status of ['Pending', 'Approved', 'Rejected', 'Hired']) assert.match(source, new RegExp(`${status}: \\{ label:`))
  assert.match(source, /\{myApplication\.remarks && /)
  // Draft re-upload: only while Pending, validated, upload then replace, then refresh.
  assert.match(source, /myApplication\?\.status === 'Pending' \? \(/)
  assert.match(source, /const hasAllowedExtension = \/\\\.\(pdf\|jpe\?g\|png\)\$\/i\.test\(file\.name\)\n    if \(!ALLOWED_DOCUMENT_TYPES\.includes\(file\.type\) && !hasAllowedExtension\) \{\n      return setReplaceMessage/)
  assert.match(source, /await uploadFile\(file, documentName\)\n      await replaceRejectedDocument\(documentId, uploaded\.fileAssetId\)\n      setMyDocuments\(await fetchMyDocuments\(\)\)/)
  assert.doesNotMatch(source, /Online re-upload is not available yet/)
  assert.doesNotMatch(source, /PhilHealth MDR is unreadable/)
  assert.match(styles, /\.applicant-status-portal__topbar \{[\s\S]*?height: 85px;/)
  assert.match(styles, /\.applicant-status-portal__content \{[\s\S]*?padding: 40px 120px;/)
  assert.match(styles, /\.applicant-status-portal__logout \{[\s\S]*?width: 110px;[\s\S]*?height: 44px;/)
})

test('Applicant Portal mobile layout matches Figma node 10:7794', () => {
  assert.match(source, /TMJ Manpower<span className="applicant-status-portal__brand-suffix"> Services<\/span>/)
  assert.match(styles, /\.applicant-status-portal__topbar \{\s+height: 85px;[\s\S]*?padding: 20px;/)
  assert.match(styles, /\.applicant-status-portal__brand \{[\s\S]*?gap: 20px;[\s\S]*?font-size: 16px;/)
  assert.match(styles, /\.applicant-status-portal__brand-suffix \{\s+display: none;/)
  assert.match(styles, /\.applicant-status-portal__content \{\s+gap: 20px;\s+padding: 24px 20px;/)
  assert.match(styles, /\.applicant-status-card \{\s+padding: 22px 28px 8px;/)
  assert.match(styles, /\.applicant-status-card li \{[\s\S]*?flex-direction: row;[\s\S]*?padding: 14px 0;/)
})

test('approved and required application sections are present', () => {
  for (const label of [
    'Blood Type',
    'Other Trainings / Certifications',
    'Legal Information',
    'Employment History',
    'Emergency Contact',
  ]) assert.match(source, new RegExp(label))
})

test('form fields expose native labels, invalid states, and linked errors', () => {
  assert.match(source, /<label htmlFor="applicant-birth-date">Date of Birth<\/label>/)
  assert.match(source, /aria-invalid=\{Boolean\(personalErrors\.birth_date\)\}/)
  assert.match(source, /aria-describedby=\{personalErrors\.birth_date \? 'applicant-birth-date-error'/)
  assert.match(source, /role="alert"/)
  assert.match(source, /aria-current=\{index === currentStep \? 'step'/)
  assert.match(source, /className="applicant-status-portal__logout" onClick=\{onLogout\} autoFocus>Log Out/)
})

test('desktop geometry and mobile containment follow the Figma frame', () => {
  assert.match(styles, /width: min\(1152px, calc\(100% - 48px\)\)/)
  assert.match(styles, /width: 32px;\s+height: 32px;\s+flex: 0 0 32px;/)
  assert.match(styles, /\.applicant-stepper__connector \{\s+height: 2px;/)
  assert.match(styles, /column-gap: 88px/)
  assert.match(styles, /min-height: 62px/)
  assert.match(styles, /@media \(max-width: 680px\)/)
  assert.match(styles, /grid-template-columns: 1fr/)
  assert.match(styles, /\.applicant-requirement-card li \{[\s\S]*?min-height: 65px/)
  assert.match(styles, /width: 120px;\s+height: 44px;/)
  assert.match(styles, /\.applicant-upload-step__actions \.applicant-primary-button \{\s+width: 300px;/)
  assert.match(styles, /\.applicant-review-card \{[\s\S]*?padding: 24px;[\s\S]*?border-radius: 10px;/)
  assert.match(styles, /\.applicant-review-edit \{[\s\S]*?width: 90px;[\s\S]*?height: 36px;/)
  assert.match(styles, /\.applicant-review-edit \{[\s\S]*?background: #f54a00;[\s\S]*?color: #fff;/)
  assert.match(styles, /\.applicant-review-back \{[\s\S]*?width: 160px;[\s\S]*?height: 62px;/)
  assert.match(styles, /\.applicant-review-back \{[\s\S]*?font-size: 16px;/)
  assert.match(styles, /\.applicant-review-submit \{[\s\S]*?height: 62px;[\s\S]*?font-size: 24px;/)
  assert.match(styles, /\.applicant-review-submit:disabled \{[\s\S]*?background: #e5e8ec;/)
})

test('Step 1 mobile layout matches Figma node 10:7294', () => {
  assert.match(source, /className=\{`applicant-mobile-stepper applicant-mobile-stepper--step-\$\{currentStep \+ 1\}`\}/)
  assert.match(source, /Step \{currentStep \+ 1\} of \{STEP_LABELS\.length\}/)
  assert.match(source, /aria-valuenow=\{currentStep \+ 1\}/)
  assert.match(styles, /\.applicant-portal--step-1,\s+\.applicant-portal--step-2,\s+\.applicant-portal--step-3 \{\s+padding: 24px 0 56px;/)
  assert.match(styles, /\.applicant-portal--step-1 \.applicant-portal__content,\s+\.applicant-portal--step-2 \.applicant-portal__content,\s+\.applicant-portal--step-3 \.applicant-portal__content \{\s+width: calc\(100% - 40px\);/)
  assert.match(styles, /\.applicant-portal--step-1 \.applicant-mobile-stepper,\s+\.applicant-portal--step-2 \.applicant-mobile-stepper,\s+\.applicant-portal--step-3 \.applicant-mobile-stepper \{[\s\S]*?height: 40px;[\s\S]*?gap: 8px;/)
  assert.match(styles, /\.applicant-mobile-stepper__track \{[\s\S]*?height: 6px;[\s\S]*?border-radius: 3px;/)
  assert.match(styles, /\.applicant-mobile-stepper__fill \{[\s\S]*?width: 33\.333%;/)
  assert.match(styles, /\.applicant-portal--step-1 \.applicant-page-header h1 \{\s+font-size: 20px;/)
  assert.match(styles, /\.applicant-portal--step-1 \.applicant-form-section > h2 \{\s+font-size: 24px;/)
  assert.match(styles, /\.applicant-portal--step-1 \.applicant-form-card \{[\s\S]*?padding: 24px 20px;/)
  assert.match(styles, /\.applicant-portal--step-1 \.applicant-field-grid \{\s+gap: 16px;/)
})

test('Step 2 mobile layout matches Figma node 10:7360', () => {
  assert.match(styles, /\.applicant-mobile-stepper--step-2 \.applicant-mobile-stepper__fill \{\s+width: 66\.667%;/)
  assert.match(styles, /\.applicant-portal--step-2 \.applicant-page-header h1 \{\s+font-size: 20px;/)
  assert.match(styles, /\.applicant-portal--step-2 \.applicant-page-header p \{[\s\S]*?font-size: 13px;/)
  assert.match(styles, /\.applicant-portal--step-2 \.applicant-upload-step__section > h2 \{\s+font-size: 24px;/)
  assert.match(styles, /\.applicant-portal--step-2 \.applicant-requirement-card \{\s+padding: 20px 18px 8px;/)
  assert.match(styles, /\.applicant-portal--step-2 \.applicant-requirement-card li \{[\s\S]*?gap: 4px;[\s\S]*?padding: 14px 0;/)
  assert.match(styles, /\.applicant-portal--step-2 \.applicant-upload-step__actions \{[\s\S]*?flex-direction: row;[\s\S]*?gap: 10px;/)
  assert.match(styles, /\.applicant-portal--step-2 \.applicant-upload-step__back,[\s\S]*?height: 62px;[\s\S]*?flex: 1;[\s\S]*?font-size: 16px;/)
})

test('Step 3 mobile layout matches Figma node 10:7480', () => {
  assert.match(source, /currentStep < 3/)
  assert.match(source, /className="applicant-review-detail-list"/)
  assert.match(source, /<dt>Contact Number:<\/dt>/)
  assert.match(source, /<dt>High School Year:<\/dt>/)
  assert.match(source, /className="applicant-review-submit__mobile">Submit<\/span>/)
  assert.match(styles, /\.applicant-mobile-stepper--step-3 \.applicant-mobile-stepper__fill \{\s+width: 100%;/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-page-header h1 \{\s+font-size: 20px;/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-review-card \{\s+padding: 24px 18px;/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-review-documents \{[\s\S]*?gap: 12px;/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-review-detail-list \{[\s\S]*?display: flex;[\s\S]*?gap: 8px;/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-review-certification \{[\s\S]*?padding: 16px;[\s\S]*?font-size: 13px;/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-review-actions \{[\s\S]*?flex-direction: row;[\s\S]*?gap: 10px;/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-review-back,[\s\S]*?height: 62px;[\s\S]*?flex: 1 1 0;[\s\S]*?font-size: 16px;/)
})

test('Step 3 enabled mobile state matches Figma node 10:7637', () => {
  assert.match(source, /type="checkbox"[\s\S]*?checked=\{hasCertifiedApplication\}/)
  assert.match(source, /disabled=\{!hasCertifiedApplication \|\| isSubmitting\}/)
  assert.match(styles, /\.applicant-review-certification input \{[\s\S]*?width: 18px;[\s\S]*?appearance: none;[\s\S]*?border-radius: 4px;/)
  assert.match(styles, /\.applicant-review-certification input:checked \{[\s\S]*?border-color: #f54a00;[\s\S]*?certification-check\.svg/)
  assert.match(styles, /\.applicant-portal--step-3 \.applicant-review-submit \{\s+padding: 10px;/)
})
