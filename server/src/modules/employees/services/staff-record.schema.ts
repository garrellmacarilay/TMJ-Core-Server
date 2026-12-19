import { z } from 'zod'
import { PERSON_NAME, PERSON_NAME_MESSAGE, validatePagibigNumber, validatePhilhealthNumber, validateSssNumber, validateTinNumber } from '../../../shared/utils/validation'

const text = z.string().trim().max(255).nullable()
const short = z.string().trim().max(100).nullable()
const name = z.string().trim().min(1).max(100).regex(PERSON_NAME, PERSON_NAME_MESSAGE)
const middleName = z.string().trim().max(100).regex(PERSON_NAME, PERSON_NAME_MESSAGE).nullable()
const contact = z.string().trim().max(50).nullable()
const address = z.string().trim().max(2000).nullable()
const date = z.iso.date().nullable()
const measure = z.number().positive().max(9999.99).nullable()
const year = z.number().int().min(1000).max(9999).nullable()
const identifier = z.string().trim().max(13)

// A patch contains changed fields only. History rows cannot be inserted, unlinked or deleted.
export const staffRecordPatch = z.strictObject({
  profile: z.strictObject({ first_name: name, middle_name: middleName, last_name: name }).partial(),
  personal_information: z.strictObject({
    address, birth_date: date, birth_place: text, civil_status: short, citizenship: short, religion: short,
    gender: z.string().trim().max(50).nullable(), height: measure, weight: measure, contact_number: contact,
    father_name: text, father_occupation: text, mother_name: text, mother_occupation: text,
    spouse_name: text, spouse_birthdate: date, spouse_birthplace: text, spouse_occupation: text,
    number_of_children: z.number().int().nonnegative().max(2147483647).nullable(), language: address,
    emergency_contact: text, emergency_contact_relationship: short,
    emergency_contact_address: address, emergency_contact_number: contact,
  }).partial(),
  government_identifiers: z.strictObject({
    sss_number: identifier.refine(validateSssNumber),
    pagibig_number: identifier.refine(validatePagibigNumber),
    philhealth_number: identifier.refine(validatePhilhealthNumber),
    tin_number: identifier.refine(validateTinNumber),
  }).partial(),
  educational_background: z.array(z.strictObject({
    school: text, course: text, from_year: year, to_year: year, graduated: z.boolean(),
  }).partial().extend({ id: z.uuid() })).min(1).max(100),
  employment_history: z.array(z.strictObject({
    company_name: z.string().trim().min(1).max(255), start_date: date, end_date: date, reason_for_leaving: address,
  }).partial().extend({ id: z.uuid() })).min(1).max(100),
  deployment: z.strictObject({
    company_id: z.uuid(), position: text, department: text, contract_start: date, contract_end: date,
    employment_status: z.enum(['Trainee', 'Regular']), hired_at: date,
  }).partial().extend({ id: z.uuid() }),
}).partial().refine(patch => Object.values(patch).some(section =>
  (Array.isArray(section) ? section : [section]).some(row => Object.keys(row).some(key => key !== 'id'))))
