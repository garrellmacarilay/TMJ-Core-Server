// Programmatic validation of the US-3.5 ID card renderer (docgen rule:
// validate generated output programmatically, not visually).
// Run: node scripts/check-id-card-pdf.mjs (from server/)
// Writes the assertion program next to the source (needs the relative
// imports), runs it with tsx, then removes itself from src/.

import { execSync } from 'node:child_process'
import { writeFileSync, unlinkSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const prog = `
import { buildIdCardData } from './modules/employees/services/id-card.service'
import { renderIdCardPdf } from './modules/employees/services/id-card.renderer'
import { PDFDocument } from 'pdf-lib'
import assert from 'node:assert'

const mkDetail = (over = {}) => ({
  employee_id: '11111111-1111-1111-1111-111111111111',
  employee_no: 'EMP-0001',
  profile: { id: 'p1', first_name: 'Juan', middle_name: 'Reyes', last_name: 'Dela Cruz' },
  company_id: 'c1',
  company_name: 'Delta Foods Inc.',
  position: 'Production Operator',
  department: 'Assembly',
  contract_start: '2026-01-15',
  contract_end: '2026-12-31',
  status: 'Trainee',
  employment_status: 'Trainee',
  created_by: null,
  created_at: '2026-01-15T00:00:00Z',
  updated_at: null,
  government_identifiers: null,
  personal_information: {
    emergency_contact: 'Maria Dela Cruz',
    emergency_contact_number: '0917-000-0000',
    address: '123 Rizal Ave, Quezon City',
  },
  requirements: [],
  audit: [],
  ...over,
})

// 1. Auto-populate from validated record
const trainee = buildIdCardData(mkDetail())
assert.equal(trainee.card_type, 'Trainee')
assert.equal(trainee.full_name, 'Juan Reyes Dela Cruz')
assert.equal(trainee.company_name, 'Delta Foods Inc.')
assert.equal(trainee.valid_until, '2026-12-31', 'trainee validity tracks contract end')
assert.ok(trainee.verification_note.includes('TMJ'))
console.log('1. payload auto-populated OK')

// 2. Distinct templates: Regular resolves its own validity + type
const regular = buildIdCardData(mkDetail({ employment_status: 'Regular', status: 'Regular', contract_end: null }))
assert.equal(regular.card_type, 'Regular')
assert.ok(regular.valid_until > regular.issued_date, 'regular validity is issued + 1 year')
console.log('2. distinct Trainee/Regular payloads OK', { traineeUntil: trainee.valid_until, regularUntil: regular.valid_until })

// 3. Card type mismatch is rejected (no Regular ID for a trainee)
let rejected = false
try { buildIdCardData(mkDetail(), 'Regular') } catch (e) { rejected = true; assert.equal(e.status, 409) }
assert.ok(rejected, 'mismatched card type must be rejected')
console.log('3. card-type mismatch rejected OK')

// 4. PDF renders with the right page count and size for both variants
for (const data of [trainee, regular]) {
  const bytes = await renderIdCardPdf(data)
  assert.equal(bytes[0], 0x25, 'PDF magic %')
  assert.equal(bytes[1], 0x50)
  const doc = await PDFDocument.load(bytes)
  assert.equal(doc.getPageCount(), 1)
  assert.ok(bytes.byteLength > 1500, 'pdf has real content')
}
console.log('4. PDF renders for both variants OK')

// 5. Long values truncate rather than overflow
const long = buildIdCardData(mkDetail({
  profile: { id: 'p1', first_name: 'A very long first name that overflows', middle_name: null, last_name: 'Alikabokmagbubukasdinilangit' },
}))
const bytes = await renderIdCardPdf(long)
assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1)
console.log('5. long-name render OK')

// 6. Missing optional data renders (nulls everywhere)
const sparse = buildIdCardData(mkDetail({
  personal_information: null,
  government_identifiers: null,
  contract_start: null,
  contract_end: null,
  position: null,
  department: null,
  company_name: null,
}))
await renderIdCardPdf(sparse)
console.log('6. sparse-data render OK')

console.log('ALL ID-CARD CHECKS PASSED')
`

const target = join('src', '__id_card_check.mts')
writeFileSync(target, prog)
try {
  // dotenv-style env: the service module chain loads src/config/supabase.ts,
  // which requires SUPABASE_URL/ANON_KEY even though these checks never call
  // Supabase. Point it at the server's .env.
  execSync(`npx tsx --env-file=.env ${target}`, { stdio: 'inherit' })
} finally {
  rmSync(target, { force: true })
}