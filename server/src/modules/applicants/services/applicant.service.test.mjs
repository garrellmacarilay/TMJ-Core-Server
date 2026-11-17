import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const serviceSource = readFileSync(new URL('./applicant.service.ts', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('../../../app.ts', import.meta.url), 'utf8')

test('Applicant uploads use the Multer buffer and original file metadata', () => {
  assert.match(serviceSource, /Authorization: `Bearer \$\{params\.accessToken\}`/)
  assert.match(serviceSource, /\.upload\(storagePath, params\.file\.buffer,/)
  assert.match(serviceSource, /original_filename: params\.file\.originalname/)
  assert.match(serviceSource, /file_type: params\.file\.mimetype/)
  assert.match(serviceSource, /await storage\.remove\(\[storagePath\]\)/)
})

test('multipart parsing is limited to the Applicant upload endpoint', () => {
  assert.match(
    appSource,
    /app\.use\('\/api\/applicants\/upload', applicantUpload\.single\('file'\)\)/
  )
  assert.doesNotMatch(appSource, /app\.use\(applicantUpload\.single/)
})
