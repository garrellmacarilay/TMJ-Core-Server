import { Router } from 'express'

export const marketingRouter = Router()

// Public information only; mount before authenticated routes.
marketingRouter.get('/faqs', (_req, res) => {
  res.json({
    requirements: 'Applicants should bring a valid government ID, updated resume, and any role-specific certifications.',
    age: 'Requirements vary by role. Please contact our team to confirm eligibility for the position you are interested in.',
    location: 'We connect candidates with opportunities across Bulacan and nearby areas. Contact our team for current openings and work locations.',
    walkIn: 'Our team is available Monday to Friday, 9:00 AM to 6:00 PM. Please call ahead to confirm walk-in availability and the documents to bring.',
  })
})
