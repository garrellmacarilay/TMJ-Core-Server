# DRAFT (governed: RBAC / data access): show workers their own client factory name

Status: **Option A approved by Gar in chat 2026-12-01 and implemented** (server `getWorkerDashboard`). Option B not applied.

## Problem

The worker dashboard's Contract History shows "Client factory: Assigned factory" (a placeholder) instead of
the real name, e.g. "Demo Workforce Client". Two causes:

1. TMJ-121 policy `client_companies_select_hr` lets only HR Staff, HR Manager, and Owner read
   `client_companies`, so the worker's `deployment → company:client_companies(company_name)` embed returns null.
2. The client reads `deployment.company_name`, but the server returns `deployment.company.company_name`.
   Fixing this alone changes nothing until (1) is decided.

## Options

**A (recommended): server returns only the name.** In `getWorkerDashboard`, after the worker's own deployment
is read with their token (RLS proves ownership), look up `client_companies.company_name` for that one
`company_id` with the service role, and return it as `deployment.company_name`.
- Exposes one field (the name of the worker's own employer). No change to RLS.
- Same pattern as `createNotification`: service role only after the caller's own read authorized it.

**B: RLS policy.** Add a SELECT policy so a worker can read a `client_companies` row they have a deployment at:

```sql
CREATE POLICY "client_companies_select_own_deployment"
ON public.client_companies FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.deployment d
  JOIN public.employees e ON e.id = d.employee_id
  WHERE d.company_id = client_companies.id AND e.profile_id = auth.uid()
));
```
- Exposes the whole row (manager, address, contact person, contact number) to the worker, not just the name.
- It's a migration on a core entity, so it goes through the migration approval and serialization rules.

## Impact and rollback

- A: one server change, plus the client reading `company_name`. Roll back by reverting the commit.
- B: a migration. Roll back with `DROP POLICY "client_companies_select_own_deployment" ON public.client_companies;`.
- Neither touches compliance logic or personal data of other users.
