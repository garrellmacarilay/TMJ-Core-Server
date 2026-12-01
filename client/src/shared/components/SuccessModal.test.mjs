import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./SuccessModal.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./SuccessModal.css', import.meta.url), 'utf8')

test('submission modal matches Figma node 10:1986', () => {
  assert.match(source, /title="Application Submitted!"/)
  assert.match(source, /applicant-form-1986\/submitted\.svg/)
  assert.match(source, /Thank you for applying\. Our HR team will review your documents/)
  assert.match(source, /className="applicant-success-modal__done"/)
  assert.match(styles, /max-width: 560px/)
  assert.match(styles, /box-sizing: border-box/)
  assert.match(styles, /padding: 48px 40px/)
  assert.match(styles, /border-radius: 16px/)
  assert.match(styles, /width: 80px;\s+height: 80px/)
  assert.match(styles, /height: 56px/)
  // The shared Modal overlay supplies the 16px side margins (p-4), so the
  // dialog fills the remaining width: 390px viewport -> 358px dialog.
  assert.match(styles, /width: min\(560px, 100%\)/)
  assert.match(styles, /@media \(max-width: 520px\)[\s\S]*?max-width: 100%/)
})

test('submission modal keeps accessible dialog behavior and visible focus', () => {
  assert.match(source, /<Modal/)
  assert.match(source, /onClick=\{onClose\}/)
  assert.match(source, /type="button"/)
  assert.match(styles, /\.applicant-success-modal__done:focus-visible/)
})
