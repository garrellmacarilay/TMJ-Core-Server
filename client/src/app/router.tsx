import { createBrowserRouter, Navigate } from 'react-router-dom'
import EntryGate from './EntryGate'

export const router = createBrowserRouter([
  // The signed-out screens have their own URLs so the browser's back button
  // returns to the landing page (SCRUM-14). App picks the screen from the path.
  ...['/', '/login', '/signup'].map((path) => ({ path, element: <EntryGate /> })),
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])
