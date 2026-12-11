import { Router } from 'express'

export const marketingRouter = Router()

// Public information only; mount before authenticated routes.
marketingRouter.get('/faqs', (_req, res) => {
  res.json({
    // Mirrors the Applicant requirements seeded in migration
    // 20261126102922_tmj_121_document_lifecycle_schema.sql (SCRUM-11); update both together.
    requirements: 'Prepare these documents: resume, 2x2 ID picture, valid government IDs, PSA birth certificate, diploma, SSS E-1 Form, PhilHealth MDR, Pag-IBIG MDF, Cedula, NBI clearance, police clearance, barangay clearance, medical certificate, and drug test result. If applicable, also prepare your marriage certificate, transcript of records, TESDA certificate, and TIN ID. You upload them in the Online Application Portal when you apply.',
    age: 'Requirements vary by role. Please contact our team to confirm eligibility for the position you are interested in.',
    location: 'We connect candidates with opportunities across Bulacan and nearby areas. Contact our team for current openings and work locations.',
    walkIn: 'Our team is available Monday to Friday, 9:00 AM to 6:00 PM. Please call ahead to confirm walk-in availability and the documents to bring.',
  })
})
