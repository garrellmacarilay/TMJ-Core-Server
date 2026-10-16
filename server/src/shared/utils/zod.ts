import { z } from 'zod'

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
    first_name: z.string().min(1, 'First name is required'),
    middle_name: z.string().nullable().optional(),
    last_name: z.string().min(1, 'Last name is required'),
  }),
  personal_information: personalInformationSchema,
  legal_information: legalInformationSchema,
  educational_background: z.array(educationalBackgroundSchema).min(1, 'At least one educational record is required'),
  employment_history: z.array(employmentHistorySchema),
  documents: z.array(documentSchema).min(1, 'At least one document is required'),
})

export type SubmitApplicationInput = z.infer<typeof submitApplicationSchema>