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

