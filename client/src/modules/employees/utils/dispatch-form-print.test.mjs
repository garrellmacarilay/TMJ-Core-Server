import assert from 'node:assert/strict'
import test from 'node:test'
import { buildDispatchFormHtml, formatFormDate } from './dispatch-form-print.ts'

const form = {
  employee_no: 'EMP-001',
  full_name: 'Juan <b>Dela</b> Cruz',
  personal_information: { gender: 'Male', birth_date: '2000-01-05', height: 170, weight: null, emergency_contact: 'Maria', emergency_contact_relationship: 'Mother' },
  government_identifiers: { sss_number: '34-1234567-8', philhealth_number: null, pagibig_number: null, tin_number: null },
  educational_background: [
    { level: 'Junior High School', school: 'Old HS', course: null, from_year: 2012, to_year: 2016, graduated: true },
    { level: 'Senior High School', school: 'Meycauayan NHS', course: null, from_year: 2016, to_year: 2018, graduated: true },
    { level: 'College', school: 'BulSU', course: 'BSIT', from_year: 2018, to_year: 2022, graduated: false },
  ],
  employment_history: [{ company_name: 'ACME', start_date: '2022-06-01', end_date: null, reason_for_leaving: 'Contract ended' }],
}

test('dispatch form is legal size, escapes text, and maps the paper fields', () => {
  const html = buildDispatchFormHtml(form, new Date(2026, 11, 11))
  assert.match(html, /@page \{ margin: 0 \}/)
  assert.doesNotMatch(html, /@page \{[^}]*size/)
  assert.doesNotMatch(html, /<b>Dela<\/b>/)
  assert.match(html, /Juan &lt;b&gt;Dela&lt;\/b&gt; Cruz/)
  assert.match(html, /<b>Date of Birth:<\/b><i>January 5, 2000<\/i>/)
  assert.match(html, /<b>Height:<\/b><i>170 cm<\/i>/)
  assert.match(html, /<b>Weight:<\/b><i><\/i>/)
  assert.match(html, /&#9679; M<\/span> <span class="o">&#9675; F/)
  // Senior High wins the single High School line; College drives Degree and Graduate.
  assert.match(html, /<b>High School:<\/b><i>Meycauayan NHS<\/i>/)
  assert.match(html, /<b>Degree:<\/b><i>BSIT<\/i>/)
  assert.match(html, /&#9675; Yes<\/span> <span class="o">&#9679; No/)
  assert.match(html, /Maria \(Mother\)/)
  assert.match(html, /<td>ACME<\/td><td>June 1, 2022<\/td><td><\/td><td>Contract ended<\/td>/)
  assert.equal(html.match(/<tr><td>/g).length, 5)
  assert.match(html, /December 11, 2026/)
})

test('formatFormDate leaves missing or bad dates blank', () => {
  assert.equal(formatFormDate(null), '')
  assert.equal(formatFormDate('nope'), '')
  assert.equal(formatFormDate('2026-02-03T10:00:00Z'), 'February 3, 2026')
})
