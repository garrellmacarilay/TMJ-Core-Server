import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import EntryGate from './EntryGate'

const PolicyPage = lazy(() => import('@/modules/marketing/components/PolicyPage'))

export const router = createBrowserRouter([
  // The signed-out screens have their own URLs so the browser's back button
  // returns to the landing page (SCRUM-14). App picks the screen from the path.
  ...['/', '/login', '/signup'].map((path) => ({ path, element: <EntryGate /> })),
  // Public policy pages. They sit outside EntryGate, so they never load Supabase.
  ...(['privacy', 'terms', 'data-deletion'] as const).map((page) => ({
    path: `/${page}`,
    element: <Suspense fallback={null}><PolicyPage page={page} /></Suspense>,
  })),
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])
