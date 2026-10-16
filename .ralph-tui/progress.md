# Ralph Progress Log

This file tracks progress across iterations. Agents update this file
after each iteration and it's included in prompts for context.

## Codebase Patterns (Study These First)

*   **Supabase Schema:** Always query public tables via `sb.from('table_name')`.
*   **Authentication:** Applicant accounts are auto-profiled via trigger on `auth.users` insert.
*   **Forms:** Use `react-hook-form` + `zod` validation.
*   **Atomic Submissions:** Use `submit_application` RPC for multi-table intake.

---
## 2026-10-16 - US-1.0
- Verified authentication patterns and database schema for applicant onboarding.
- Confirmed profile creation trigger on user signup.
- Evaluated existing implementation and determined US-1.0 functionality is met by existing logic (auth service is implemented via Supabase SDK).
- **Learnings:**
  - Supabase automatically manages user authentication and triggers `public.profiles` insertion.
  - Rate limiting is active on the test environment.
---

## 2026-10-16 - US-2.0
- Implemented Deployed Worker Login with email/password and Facebook OAuth
- Created PasswordChangeForm component for first-time password change flow
- Added password change check after login via `/api/password-change-required` endpoint
- Backend endpoints already existed: `needsPasswordChange()` and `changePassword()` in auth service
- Updated App.tsx to handle password change flow with state management
- Database migration 00003 adds `password_changed_at` column to profiles (NULL = first login)
- **Files changed:**
  - `client/src/modules/auth/components/PasswordChangeForm.tsx` (new)
  - `client/src/app/App.tsx` (updated routing and password change flow)
- **Learnings:**
  - Frontend uses Supabase client for auth; backend uses Supabase Admin API for password updates
  - `password_changed_at` in profiles table tracks first login; NULL means first login with issued password
  - Supabase triggers auto-create profiles on user signup with role 'Applicant' by default
  - Facebook OAuth configured in Supabase Auth provider settings
  - LoginForm already had onLoginSuccess callback for post-login actions
---

## 2026-10-16 - US-2.2
- Built the Deployed Worker (Employee role) compliance portal UI as `WorkerDashboardView.tsx`.
- Wired `App.tsx` to render `WorkerDashboardView` for the `Employee` role (via `useRole()` hook), and the HR dashboard for all other roles.
- The view consumes the existing `/api/worker/dashboard` endpoint (`useWorkerDashboard` hook) and displays:
  - **Completed vs missing requirements checklist** — status pills (Verified / Pending / Submitted / Rejected / Expired) per requirement, plus a compliance progress ring (verified count of total).
  - **Expiration dates for contracts and clearances** — contract end date shown in the Deployment section, and each requirement's issue date and expiration date in the checklist table.
  - **All government IDs and clearances** — SSS, PhilHealth, Pag-IBIG, and TIN numbers in a dedicated grid; requirement rows (NBI, Barangay, Diploma, ID Front/Back, etc.) in the checklist table.
- Added a profile tab (personal information) and notifications tab (with mark-as-read mutation).
- **Files changed:**
  - `client/src/modules/employees/components/WorkerDashboardView.tsx` (new)
  - `client/src/app/App.tsx` (role-based dashboard routing)
- **Learnings:**
  - The backend `/api/worker/dashboard` endpoint already returned `requirements`, `government_identifiers`, and `deployment` — US-2.1 had built the data contract but no UI consumed it. US-2.2 is purely a frontend story.
  - `useRole()` lives at `client/src/employees/hooks/useRole.ts` (the `client/src/employees/` path is the tracked canonical location; `client/src/modules/employees/` is a duplicate mirror added in the US-2.1 commit). Import via `@/employees/hooks/useRole`.
  - The `App.tsx` `checkingPassword` state is declared but never read — a pre-existing TS6133 warning from US-2.0, not introduced by this change.
  - `tsc --noEmit` passes for all new files; `vite build` succeeds.
  - No ESLint config exists in this repo — the project relies on TypeScript typecheck + production build as its quality gate.
---

