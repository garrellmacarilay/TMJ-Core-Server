import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const serviceSource = readFileSync(new URL('./applicant.service.ts', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('../../../app.ts', import.meta.url), 'utf8')

test('Applicant uploads use the Multer buffer and original file metadata', () => {
  assert.match(serviceSource, /await uploadPrivateFile\(\{[\s\S]*?buffer: params\.file\.buffer,/)
  assert.match(serviceSource, /original_filename: params\.file\.originalname/)
  assert.match(serviceSource, /file_type: params\.file\.mimetype/)
  assert.match(serviceSource, /await deletePrivateFile\(uploaded\.key\)/)
})

test('HR review previews sign B2 assets and tolerate signing failures', () => {
  assert.match(serviceSource, /asset\?\.storage_provider === 'b2' && asset\.storage_path/)
  assert.match(serviceSource, /createPrivateDownloadUrl\(asset\.storage_path, asset\.original_filename\)\.catch\(\(\) => null\)/)
})

test('applicant self reads run under the caller token, not the revoked anon client', () => {
  assert.doesNotMatch(serviceSource, /import \{ supabase \} from '\.\.\/\.\.\/\.\.\/config\/supabase'/)
  assert.match(serviceSource, /async getApplicantProfile\(userId: string, accessToken: string\)[\s\S]{0,300}this\.hrClient\(accessToken\)/)
  assert.match(serviceSource, /async listDocuments\(userId: string, accessToken: string\)[\s\S]*?\.eq\('is_current', true\)/)
})

test('applicant profile exposes own application status and only rejection remarks', () => {
  assert.match(serviceSource, /\.select\('id, application_no, status, date_applied, remarks'\)\s*\.eq\('profile_id', userId\)/)
  assert.match(serviceSource, /remarks: applicant\.status === 'Rejected' \? applicant\.remarks \?\? null : null/)
})

test('multipart parsing is limited to the Applicant upload endpoint', () => {
  assert.match(
    appSource,
    /app\.use\('\/api\/applicants\/upload', applicantUpload\.single\('file'\)\)/
  )
  assert.doesNotMatch(appSource, /app\.use\(applicantUpload\.single/)
})
