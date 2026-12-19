import { z } from 'zod'
import { PERSON_NAME, PERSON_NAME_MESSAGE } from './validation'

export const educationLevelSchema = z.enum([
  'Elementary',
  'Junior High School',
  'Senior High School',
  'College',
  'Masters',
  'Doctorate',
])

export const categorySchema = z.enum(['Government', 'Clearance', 'Education', 'Identity'])

export const personalInformationSchema = z.object({
  birth_date: z.string().nullable().optional(),
  birth_place: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  civil_status: z.string().nullable().optional(),
  citizenship: z.string().nullable().optional(),
  religion: z.string().nullable().optional(),
  blood_type: z.string().max(10, 'Blood type must be 10 characters or fewer').nullable().optional(),
  height: z.number().nullable().optional(),
  weight: z.number().nullable().optional(),
  address: z.string().nullable().optional(),
  contact_number: z.string().nullable().optional(),
  father_name: z.string().nullable().optional(),
  father_occupation: z.string().nullable().optional(),
  mother_name: z.string().nullable().optional(),
  mother_occupation: z.string().nullable().optional(),
  spouse_name: z.string().nullable().optional(),
  spouse_birthdate: z.string().nullable().optional(),
  spouse_birthplace: z.string().nullable().optional(),
  spouse_occupation: z.string().nullable().optional(),
  number_of_children: z.number().int().default(0),
  language: z.string().nullable().optional(),
  other_trainings_certifications: z.string().max(2000, 'Trainings and certifications must be 2000 characters or fewer').nullable().optional(),
  emergency_contact: z.string().nullable().optional(),
  emergency_contact_address: z.string().nullable().optional(),
  emergency_contact_number: z.string().nullable().optional(),
  emergency_contact_relationship: z.string().nullable().optional(),
})

export const legalInformationSchema = z.object({
  sss_number: z.string().nullable().optional(),
  pagibig_number: z.string().nullable().optional(),
  philhealth_number: z.string().nullable().optional(),
  tin_number: z.string().nullable().optional(),
})

export const educationalBackgroundSchema = z.object({
  level: educationLevelSchema,
  school: z.string().nullable().optional(),
  course: z.string().nullable().optional(),
  from_year: z.number().int().nullable().optional(),
  to_year: z.number().int().nullable().optional(),
  graduated: z.boolean().default(false),
})

export const employmentHistorySchema = z.object({
  company_name: z.string().min(1, 'Company name is required'),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  reason_for_leaving: z.string().nullable().optional(),
})

export const documentSchema = z.object({
  category: categorySchema,
  document_name: z.string().min(1, 'Document name is required'),
  original_filename: z.string().min(1, 'File name is required'),
  file_type: z.string().nullable().optional(),
  file_size: z.number().nullable().optional(),
  bucket: z.string().nullable().optional(),
  storage_path: z.string().nullable().optional(),
  requirement_id: z.string().nullable().optional(),
  file_asset_id: z.string().nullable().optional(),
})

export const submitApplicationSchema = z.object({
  profile: z.object({
    first_name: z.string().min(1, 'First name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE),
    middle_name: z.string().regex(PERSON_NAME, PERSON_NAME_MESSAGE).nullable().optional(),
    last_name: z.string().min(1, 'Last name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE),
  }),
  personal_information: personalInformationSchema,
  legal_information: legalInformationSchema,
  educational_background: z.array(educationalBackgroundSchema).min(1, 'At least one educational record is required'),
  employment_history: z.array(employmentHistorySchema),
  documents: z.array(documentSchema).min(1, 'At least one document is required'),
})

export type SubmitApplicationInput = z.infer<typeof submitApplicationSchema>

// --- US-3.4 HR application review schemas ---------------------------------

/** Profile name fields HR Staff may correct while reviewing an application. */
export const reviewProfileSchema = z.object({
  first_name: z.string().min(1, 'First name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE),
  middle_name: z.string().regex(PERSON_NAME, PERSON_NAME_MESSAGE).nullable().optional(),
  last_name: z.string().min(1, 'Last name is required').regex(PERSON_NAME, PERSON_NAME_MESSAGE),
})

/** Educational-background row in a review correction. `id` marks an existing
 *  row to update; a missing id inserts a new row; rows omitted from the payload
 *  are deleted (see ApplicationReviewService.syncChildRows). */
export const reviewEducationalBackgroundSchema = educationalBackgroundSchema.extend({
  id: z.string().optional(),
})

export const reviewEmploymentHistorySchema = employmentHistorySchema.extend({
  id: z.string().optional(),
})

/** Partial correction of an application's submitted data (US-3.4). Each
 *  section is optional and replaces that section's stored data. */
export const updateApplicationSchema = z.object({
  profile: reviewProfileSchema.optional(),
  personal_information: personalInformationSchema.optional(),
  legal_information: legalInformationSchema.optional(),
  educational_background: z.array(reviewEducationalBackgroundSchema).optional(),
  employment_history: z.array(reviewEmploymentHistorySchema).optional(),
})

export const applicationDecisionSchema = z
  .object({
    decision: z.enum(['Approved', 'Rejected']),
    remarks: z.string().nullable().optional(),
  })
  .refine(
    (d) => d.decision !== 'Rejected' || (d.remarks ?? '').trim().length > 0,
    { message: 'A reason is required when rejecting an application.', path: ['remarks'] }
  )

export const archiveWorkerSchema = z.object({
  reason: z.string().trim().min(1, 'A reason is required to archive a worker.').max(500),
})

export const contractExtensionSchema = z.object({
  new_contract_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.')
    // Round-trip rejects impossible dates such as 2027-02-30 that Date would roll over.
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`)
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    }, 'Use a valid date.'),
  reason: z.string().trim().min(1, 'A reason is required to extend a contract.').max(500),
})

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((value) => value || null).nullable().optional()

export const clientCompanySchema = z.object({
  company_name: z.string().trim().min(1, 'Company name is required.').max(255),
  manager_name: optionalText(255),
  address: optionalText(1000),
  contact_person: optionalText(255),
  contact_number: optionalText(50),
})

/** The controller requires a reason for the request and delete actions only. */
export const factoryDeletionSchema = z.object({
  reason: z.string().trim().max(500, 'The reason must be 500 characters or fewer.').optional(),
})

export const positionSchema = z.object({
  name: z.string().trim().min(1, 'Position name is required.').max(255),
  description: optionalText(1000),
  active: z.boolean().optional(),
})

/** Self-service identity fields only; role, status, and email are not editable here. */
export const selfProfileSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required.').max(100).regex(PERSON_NAME, PERSON_NAME_MESSAGE),
  middle_name: z.string().trim().max(100).regex(PERSON_NAME, PERSON_NAME_MESSAGE).transform((value) => value || null).nullable().optional(),
  last_name: z.string().trim().min(1, 'Last name is required.').max(100).regex(PERSON_NAME, PERSON_NAME_MESSAGE),
}).strict()

export const documentRejectionSchema = z.object({
  reason: z.string().trim().min(1, 'A reason is required when rejecting a document.').max(500),
})

export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>
export type ApplicationDecisionInput = z.infer<typeof applicationDecisionSchema>
