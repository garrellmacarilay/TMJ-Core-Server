/**
 * Shared validation helpers for the Online Application Portal (US-1.1).
 *
 * Government ID numbers are stored as free text per the schema, but we still
 * want basic format checks so HR Staff review starts from sane data.
 */

const SSS_RE = /^\d{9,10}$/
const PHILHEALTH_RE = /^\d{12}$/
const PAGIBIG_RE = /^\d{12}$/
const TIN_RE = /^\d{9}-\d{3}$/

/** Person names (SCRUM-28): letters in any script, spaces, period, apostrophe and hyphen only,
 *  so "Ma. Ñiño O'Neil-Dela Cruz Jr." passes but digits, "!" and markup such as "<b>" are refused.
 *  Surrounding spaces and an empty value are left to each schema's own trim/required rules. */
export const PERSON_NAME = /^\s*(?:[\p{L}\p{M}][\p{L}\p{M} \u00a0.'’-]*)?$/u
export const PERSON_NAME_MESSAGE = 'Names may contain only letters, spaces, periods, apostrophes and hyphens.'

export function validateSssNumber(value: string | null | undefined): boolean {
  if (!value) return true
  return SSS_RE.test(value.trim())
}

export function validatePhilhealthNumber(value: string | null | undefined): boolean {
  if (!value) return true
  return PHILHEALTH_RE.test(value.trim())
}

export function validatePagibigNumber(value: string | null | undefined): boolean {
  if (!value) return true
  return PAGIBIG_RE.test(value.trim())
}

export function validateTinNumber(value: string | null | undefined): boolean {
  if (!value) return true
  return TIN_RE.test(value.trim())
}

export function validateEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function validatePassword(value: string): boolean {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value)
}

export interface ValidationError {
  field: string
  message: string
}

export function validateApplication(input: {
  profile: { first_name: string; middle_name?: string | null; last_name: string }
  personal_information: {
    birth_date?: string | null
    birth_place?: string | null
    gender?: string | null
    civil_status?: string | null
    citizenship?: string | null
    contact_number?: string | null
    address?: string | null
    father_name?: string | null
    mother_name?: string | null
  }
  legal_information: {
    sss_number?: string | null
    pagibig_number?: string | null
    philhealth_number?: string | null
    tin_number?: string | null
  }
  educational_background: Array<{
    level: string
    school?: string | null
    course?: string | null
    from_year?: number | null
    to_year?: number | null
    graduated?: boolean
  }>
  employment_history: Array<{
    company_name: string
    start_date?: string | null
    end_date?: string | null
    reason_for_leaving?: string | null
  }>
  documents: Array<{
    category: string
    document_name: string
    original_filename: string
  }>
}): ValidationError[] {
  const errors: ValidationError[] = []

  if (!input.profile.first_name?.trim()) {
    errors.push({ field: 'profile.first_name', message: 'First name is required.' })
  }
  if (!input.profile.last_name?.trim()) {
    errors.push({ field: 'profile.last_name', message: 'Last name is required.' })
  }

  const pi = input.personal_information
  if (!pi.birth_date) {
    errors.push({ field: 'personal_information.birth_date', message: 'Date of birth is required.' })
  }
  if (!pi.gender) {
    errors.push({ field: 'personal_information.gender', message: 'Sex is required.' })
  }
  if (!pi.civil_status) {
    errors.push({ field: 'personal_information.civil_status', message: 'Civil status is required.' })
  }
  if (!pi.citizenship) {
    errors.push({ field: 'personal_information.citizenship', message: 'Citizenship is required.' })
  }
  if (!pi.address?.trim()) {
    errors.push({ field: 'personal_information.address', message: 'Address is required.' })
  }
  if (!pi.contact_number?.trim()) {
    errors.push({ field: 'personal_information.contact_number', message: 'Contact number is required.' })
  }
  if (!pi.father_name?.trim()) {
    errors.push({ field: 'personal_information.father_name', message: "Father's name is required." })
  }
  if (!pi.mother_name?.trim()) {
    errors.push({ field: 'personal_information.mother_name', message: "Mother's name is required." })
  }

  const li = input.legal_information
  if (li.sss_number && !validateSssNumber(li.sss_number)) {
    errors.push({ field: 'legal_information.sss_number', message: 'SSS number must be 9-10 digits.' })
  }
  if (li.philhealth_number && !validatePhilhealthNumber(li.philhealth_number)) {
    errors.push({ field: 'legal_information.philhealth_number', message: 'PhilHealth number must be 12 digits.' })
  }
  if (li.pagibig_number && !validatePagibigNumber(li.pagibig_number)) {
    errors.push({ field: 'legal_information.pagibig_number', message: 'Pag-IBIG number must be 12 digits.' })
  }
  if (li.tin_number && !validateTinNumber(li.tin_number)) {
    errors.push({ field: 'legal_information.tin_number', message: 'TIN must be in the format 123-456-789.' })
  }

  const validLevels = new Set([
    'Elementary',
    'Junior High School',
    'Senior High School',
    'College',
    'Masters',
    'Doctorate',
  ])
  input.educational_background.forEach((edu, i) => {
    if (!validLevels.has(edu.level)) {
      errors.push({ field: `educational_background[${i}].level`, message: 'Invalid educational level.' })
    }
    if (edu.from_year && edu.to_year && edu.from_year > edu.to_year) {
      errors.push({
        field: `educational_background[${i}].to_year`,
        message: 'End year must be greater than or equal to start year.',
      })
    }
  })

  input.employment_history.forEach((emp, i) => {
    if (!emp.company_name?.trim()) {
      errors.push({ field: `employment_history[${i}].company_name`, message: 'Company name is required.' })
    }
    if (emp.start_date && emp.end_date && emp.start_date > emp.end_date) {
      errors.push({
        field: `employment_history[${i}].end_date`,
        message: 'End date must be greater than or equal to start date.',
      })
    }
  })

  if (input.documents.length === 0) {
    errors.push({ field: 'documents', message: 'At least one document is required.' })
  }

  return errors
}