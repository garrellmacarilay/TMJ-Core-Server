-- ============================================================================
-- 00005 (DRAFT — GOVERNED CHANGE, NOT APPLIED)
-- No-hard-delete RLS hardening for US-3.11 (Data Integrity & Record Immutability)
-- ============================================================================
--
-- Status:   DRAFTED, pending approval from Gar (see rules/AGENTS.md —
--           "Schema migrations" is a governed category; draft, don't apply).
-- Why:      US-3.11 AC1: "Prevent hard deletion of historical worker records."
--           00001_initial_schema.sql grants `employees_all_hr` /
--           `deployment_all_hr` as FOR ALL, which INCLUDES DELETE — any HR
--           Staff token can hard-DELETE a worker row (and every child row
--           cascades: government_identifiers, requirements, deployment…).
--           The application layer never calls DELETE on these tables (US-3.11
--           removed the last one), but the database is the enforcement
--           boundary the project trusts (RLS, not app code — see the US-3.1
--           learning in .ralph-tui/progress.md), so DELETE must be revoked at
--           the policy level too.
-- Impact:   Replaces the three FOR ALL policies on the worker-record tables
--           with SELECT + INSERT + UPDATE scoped to the same three HR
--           operational roles. No DELETE policy is created, so DELETE is
--           denied by default under RLS. No columns, types, or grants change.
--           The archive flow (soft-delete via profiles.status = 'Inactive' +
--           deployment.status = 'Ended') is UPDATE-only and unaffected.
-- Scope:    public.employees, public.deployment, public.employee_requirements
--           (the "historical worker records" of US-3.11). Tables whose child
--           rows are user-managed lists (applicant_educational_background /
--           applicant_employment_history row-sync in US-3.4) are NOT touched —
--           those deletes are row corrections, not record destruction, and
--           are separately audited.
-- Rollback: Re-create the three FOR ALL policies named below (safe — no data
--           touched), i.e. re-run the policy block from
--           00001_initial_schema.sql section 26 for these three tables.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- EMPLOYEES — SELECT / INSERT / UPDATE only; no DELETE policy exists.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "employees_all_hr" ON public.employees;

DROP POLICY IF EXISTS "employees_select_hr" ON public.employees;
CREATE POLICY "employees_select_hr" ON public.employees
    FOR SELECT USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- Employees are created by HR (US-3.1 create flow) — insert stays HR-scoped.
DROP POLICY IF EXISTS "employees_insert_hr" ON public.employees;
CREATE POLICY "employees_insert_hr" ON public.employees
    FOR INSERT WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name)
                        OR public.current_user_has_role('HR Manager'::public.role_name)
                        OR public.current_user_has_role('Owner'::public.role_name));

-- All corrections are soft-updates (US-3.11 AC2); the row itself is immutable
-- in the delete sense — status/fields change, existence does not.
DROP POLICY IF EXISTS "employees_update_hr" ON public.employees;
CREATE POLICY "employees_update_hr" ON public.employees
    FOR UPDATE USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- (The worker's own read-only policy "employees_select_own" from 00001 is
--  untouched — workers can still view their own record.)

-- ----------------------------------------------------------------------------
-- DEPLOYMENT — SELECT / INSERT / UPDATE only; no DELETE policy exists.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "deployment_all_hr" ON public.deployment;

DROP POLICY IF EXISTS "deployment_select_hr" ON public.deployment;
CREATE POLICY "deployment_select_hr" ON public.deployment
    FOR SELECT USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

DROP POLICY IF EXISTS "deployment_insert_hr" ON public.deployment;
CREATE POLICY "deployment_insert_hr" ON public.deployment
    FOR INSERT WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name)
                        OR public.current_user_has_role('HR Manager'::public.role_name)
                        OR public.current_user_has_role('Owner'::public.role_name));

-- Ended contracts are history (status = 'Ended'), never removed rows.
DROP POLICY IF EXISTS "deployment_update_hr" ON public.deployment;
CREATE POLICY "deployment_update_hr" ON public.deployment
    FOR UPDATE USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- ----------------------------------------------------------------------------
-- EMPLOYEE_REQUIREMENTS — SELECT / INSERT / UPDATE only; no DELETE policy.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "emp_req_all_hr" ON public.employee_requirements;

DROP POLICY IF EXISTS "emp_req_select_hr" ON public.employee_requirements;
CREATE POLICY "emp_req_select_hr" ON public.employee_requirements
    FOR SELECT USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- Requirement rows are initialized for every employee at creation (US-3.1).
DROP POLICY IF EXISTS "emp_req_insert_hr" ON public.employee_requirements;
CREATE POLICY "emp_req_insert_hr" ON public.employee_requirements
    FOR INSERT WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name)
                        OR public.current_user_has_role('HR Manager'::public.role_name)
                        OR public.current_user_has_role('Owner'::public.role_name));

-- Requirement-status corrections are the audited soft-update path.
DROP POLICY IF EXISTS "emp_req_update_hr" ON public.employee_requirements;
CREATE POLICY "emp_req_update_hr" ON public.employee_requirements
    FOR UPDATE USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- ============================================================================
-- END OF DRAFT MIGRATION
-- ============================================================================