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
})
