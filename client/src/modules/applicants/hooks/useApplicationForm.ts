import { useState, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  LegalInformation,
  DocumentEntry,
} from '../types'

// Zod schemas for each step
export const personalInfoSchema = z.object({
  birth_date: z.string().min(1, 'Date of birth is required'),
  birth_place: z.string().min(1, 'Place of birth is required'),
  gender: z.string().min(1, 'Gender is required'),
  civil_status: z.string().min(1, 'Civil status is required'),
  citizenship: z.string().min(1, 'Nationality is required'),
  religion: z.string().optional().nullable(),
  blood_type: z.string().max(10, 'Blood type must be 10 characters or fewer').optional().nullable(),
  height: z.number().optional().nullable(),
  weight: z.number().optional().nullable(),
  address: z.string().min(1, 'Address is required'),
  contact_number: z.string().min(1, 'Contact number is required'),
  father_name: z.string().min(1, "Father's name is required"),
  father_occupation: z.string().optional().nullable(),
  mother_name: z.string().min(1, "Mother's name is required"),
  mother_occupation: z.string().optional().nullable(),
  spouse_name: z.string().optional().nullable(),
  spouse_birthdate: z.string().optional().nullable(),
  spouse_birthplace: z.string().optional().nullable(),
  spouse_occupation: z.string().optional().nullable(),
  number_of_children: z.number().int().min(0, 'Number of children cannot be negative'),
  language: z.string().optional().nullable(),
  other_trainings_certifications: z.string().max(2000, 'Trainings and certifications must be 2000 characters or fewer').optional().nullable(),
  emergency_contact: z.string().min(1, 'Emergency contact is required'),
  emergency_contact_address: z.string().min(1, 'Emergency contact address is required'),
  emergency_contact_number: z.string().min(1, 'Emergency contact number is required'),
  emergency_contact_relationship: z.string().min(1, 'Emergency contact relationship is required'),
})

export const legalInfoSchema = z.object({
  sss_number: z.string().optional().nullable(),
  pagibig_number: z.string().optional().nullable(),
  philhealth_number: z.string().optional().nullable(),
  tin_number: z.string().optional().nullable(),
})

export const educationEntrySchema = z.object({
  level: z.enum(['Elementary', 'Junior High School', 'Senior High School', 'College', 'Masters', 'Doctorate']),
  school: z.string().optional().nullable(),
  course: z.string().optional().nullable(),
  from_year: z.number().optional().nullable(),
  to_year: z.number().optional().nullable(),
  graduated: z.boolean(),
})

export const employmentEntrySchema = z.object({
  company_name: z.string().min(1, 'Company name is required'),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  reason_for_leaving: z.string().optional().nullable(),
})

export const documentEntrySchema = z.object({
  category: z.enum(['Government', 'Clearance', 'Education', 'Identity']),
  document_name: z.string().min(1, 'Document name is required'),
  original_filename: z.string().min(1, 'File name is required'),
  file_type: z.string().optional().nullable(),
  file_size: z.number().optional().nullable(),
  bucket: z.string().optional().nullable(),
  storage_path: z.string().optional().nullable(),
  requirement_id: z.string().optional().nullable(),
  file_asset_id: z.string().optional().nullable(),
})

export const submitApplicationSchema = z.object({
  profile: z.object({
    first_name: z.string().min(1, 'First name is required'),
    middle_name: z.string().optional().nullable(),
    last_name: z.string().min(1, 'Last name is required'),
  }),
  personal_information: personalInfoSchema,
  legal_information: legalInfoSchema,
  educational_background: z.array(educationEntrySchema).min(1, 'At least one educational record is required'),
  employment_history: z.array(employmentEntrySchema),
  documents: z.array(documentEntrySchema).min(1, 'At least one document is required'),
})

export type SubmitApplicationInput = z.infer<typeof submitApplicationSchema>
type PersonalInfoFormData = z.infer<typeof personalInfoSchema>
type EducationEntryFormData = z.infer<typeof educationEntrySchema>
type EmploymentEntryFormData = z.infer<typeof employmentEntrySchema>

const initialPersonalInfo: PersonalInfoFormData = {
  birth_date: '',
  birth_place: '',
  gender: '',
  civil_status: '',
  citizenship: 'Filipino',
  religion: null,
  blood_type: null,
  height: null,
  weight: null,
  address: '',
  contact_number: '',
  father_name: '',
  father_occupation: null,
  mother_name: '',
  mother_occupation: null,
  spouse_name: null,
  spouse_birthdate: null,
  spouse_birthplace: null,
  spouse_occupation: null,
  number_of_children: 0,
  language: null,
  other_trainings_certifications: null,
  emergency_contact: '',
  emergency_contact_address: '',
  emergency_contact_number: '',
  emergency_contact_relationship: '',
}

const initialLegalInfo: LegalInformation = {
  sss_number: null,
  pagibig_number: null,
  philhealth_number: null,
  tin_number: null,
}

const initialEducation: EducationEntryFormData[] = [
  {
    level: 'College',
    school: null,
    course: null,
    from_year: null,
    to_year: null,
    graduated: false,
  },
  {
    level: 'Senior High School',
    school: null,
    course: null,
    from_year: null,
    to_year: null,
    graduated: false,
  },
]

const initialEmployment: EmploymentEntryFormData[] = []

export function useApplicationForm() {
  const [currentStep, setCurrentStep] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitResult, setSubmitResult] = useState<{ success: boolean; message: string; application_no?: string } | null>(null)
  const [profile, setProfile] = useState({ first_name: '', middle_name: '', last_name: '' })

  const personalForm = useForm<PersonalInfoFormData>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: initialPersonalInfo,
    mode: 'onChange',
  })

  const legalForm = useForm<LegalInformation>({
    resolver: zodResolver(legalInfoSchema),
    defaultValues: initialLegalInfo,
    mode: 'onChange',
  })

  const [educationEntries, setEducationEntries] = useState<EducationEntryFormData[]>(initialEducation)
  const [employmentEntries, setEmploymentEntries] = useState<EmploymentEntryFormData[]>(initialEmployment)
  const [documents, setDocuments] = useState<DocumentEntry[]>([])

  const addEducation = useCallback(() => {
    setEducationEntries((prev) => [...prev, { level: 'College', school: null, course: null, from_year: null, to_year: null, graduated: false }])
  }, [])

  const removeEducation = useCallback((index: number) => {
    setEducationEntries((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const updateEducation = useCallback((index: number, field: keyof EducationEntryFormData, value: unknown) => {
    setEducationEntries((prev) => prev.map((e, i) => (i === index ? { ...e, [field]: value } : e)))
  }, [])

  const addEmployment = useCallback(() => {
    setEmploymentEntries((prev) => [...prev, { company_name: '', start_date: null, end_date: null, reason_for_leaving: null }])
  }, [])

  const removeEmployment = useCallback((index: number) => {
    setEmploymentEntries((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const updateEmployment = useCallback((index: number, field: keyof EmploymentEntryFormData, value: unknown) => {
    setEmploymentEntries((prev) => prev.map((e, i) => (i === index ? { ...e, [field]: value } : e)))
  }, [])

  const addDocument = useCallback((doc: DocumentEntry) => {
    setDocuments((prev) => [...prev, doc])
  }, [])

  const removeDocument = useCallback((index: number) => {
    setDocuments((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const nextStep = useCallback(() => {
    setCurrentStep((prev) => Math.min(prev + 1, 4))
  }, [])

  const prevStep = useCallback(() => {
    setCurrentStep((prev) => Math.max(prev - 1, 0))
  }, [])

  const validateCurrentStep = useCallback(async () => {
    switch (currentStep) {
      case 0:
        return await personalForm.trigger()
      case 1:
        return await legalForm.trigger()
      case 2: {
        let valid = true
        for (let i = 0; i < educationEntries.length; i++) {
          const result = educationEntrySchema.safeParse(educationEntries[i])
          if (!result.success) valid = false
        }
        return valid
      }
      case 3: {
        let valid = true
        for (let i = 0; i < employmentEntries.length; i++) {
          const result = employmentEntrySchema.safeParse(employmentEntries[i])
          if (!result.success) valid = false
        }
        return valid
      }
      case 4:
        return documents.length > 0
      default:
        return true
    }
  }, [currentStep, personalForm, legalForm, educationEntries, employmentEntries, documents])

  const getFormData = useCallback((): SubmitApplicationInput => {
    return {
      profile: {
        first_name: profile.first_name,
        middle_name: profile.middle_name || null,
        last_name: profile.last_name,
      },
      personal_information: personalForm.getValues(),
      legal_information: legalForm.getValues(),
      educational_background: educationEntries.filter((entry) => entry.school?.trim()),
      employment_history: employmentEntries.filter((entry) => entry.company_name.trim()),
      documents,
    }
  }, [personalForm, legalForm, educationEntries, employmentEntries, documents, profile])

  const reset = useCallback(() => {
    personalForm.reset(initialPersonalInfo)
    legalForm.reset(initialLegalInfo)
    setEducationEntries(initialEducation)
    setEmploymentEntries(initialEmployment)
    setDocuments([])
    setProfile({ first_name: '', middle_name: '', last_name: '' })
    setCurrentStep(0)
    setSubmitResult(null)
  }, [personalForm, legalForm])

  return {
    currentStep,
    setCurrentStep,
    isSubmitting,
    setIsSubmitting,
    submitResult,
    setSubmitResult,
    profile,
    setProfile,
    personalForm,
    legalForm,
    educationEntries,
    setEducationEntries,
    employmentEntries,
    setEmploymentEntries,
    documents,
    setDocuments,
    addEducation,
    removeEducation,
    updateEducation,
    addEmployment,
    removeEmployment,
    updateEmployment,
    addDocument,
    removeDocument,
    nextStep,
    prevStep,
    validateCurrentStep,
    getFormData,
    reset,
  }
}
