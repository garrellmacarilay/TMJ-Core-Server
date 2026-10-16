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

