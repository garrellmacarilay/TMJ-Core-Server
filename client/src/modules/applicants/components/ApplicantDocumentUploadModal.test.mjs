import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ApplicantDocumentUploadModal.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./ApplicantDocumentUploadModal.css', import.meta.url), 'utf8')

test('upload modal implements the supplied empty and single-file Figma states', () => {
  assert.match(source, /Upload Required Document/)
  assert.match(source, /Drag and drop files here/)
  assert.match(source, /One document already uploaded/)
  assert.match(source, /PDF, JPG, or PNG — up to 10MB per file/)
  assert.match(source, /Only one document can be uploaded for this requirement/)
  assert.match(source, /Remove the selected file to choose another/)
  assert.match(source, /disabled=\{!selectedFile \|\| hasUploadedDocument \|\| isUploading\}/)
  assert.match(source, /\{selectedFile && \(/)
})

test('upload modal preserves dialog and control accessibility', () => {
  assert.match(source, /title="Upload Required Document"/)
  assert.match(source, /overlayClassName="applicant-upload-modal-overlay"/)
  assert.match(source, /aria-label="Close upload dialog"/)
  assert.match(source, /htmlFor="applicant-upload-file"/)
  assert.match(source, /aria-label=\{`Remove \$\{fileName\}`\}/)
  assert.match(source, /role="alert"/)
})

test('upload modal geometry matches Figma nodes 10:1828 and 10:1960', () => {
  assert.match(styles, /max-width: 560px/)
  assert.match(styles, /background: #fff/)
  assert.match(styles, /background: rgba\(0, 0, 0, 0\.7\)/)
  assert.match(styles, /font-family: 'Poppins', 'Inter', sans-serif/)
  assert.match(styles, /padding: 32px/)
  assert.match(styles, /height: 180px/)
  assert.match(styles, /width: 140px/)
  assert.match(styles, /min-height: 50px/)
  assert.match(styles, /height: 62px/)
})
