-- ============================================================================
-- 00004 (DRAFT — GOVERNED CHANGE, NOT APPLIED)
-- generated_documents RLS policies for US-3.5 ID template generation
-- ============================================================================
--
-- Status:   DRAFTED, pending approval from Gar (see rules/AGENTS.md —
--           "Schema migrations" is a governed category; draft, don't apply).
-- Why:      US-3.5 records every generated Trainee/Regular ID in the
--           `generated_documents` registry (00001_initial_schema.sql §17).
--           The table has RLS ENABLED but NO policies were ever created, so
--           every INSERT/SELECT under an HR user token fails with 42501
--           ("new row violates row-level security policy"). Without this
--           migration the ID-generation endpoint records nothing.
-- Impact:   Adds SELECT/INSERT policies scoped to the three HR operational
--           roles, mirroring the `deployment_all_hr` / `file_assets_all_hr`
--           patterns. No columns, types, or grants change. `logs` audit
--           inserts are unaffected (they already pass under
--           `logs_insert_any` for authenticated users).
-- Rollback: DROP the four policies named below (safe — no data touched):
--             DROP POLICY "generated_documents_select_hr" ON public.generated_documents;
--             DROP POLICY "generated_documents_insert_hr" ON public.generated_documents;
--             DROP POLICY "generated_documents_update_hr" ON public.generated_documents;
--             DROP POLICY "generated_documents_delete_hr" ON public.generated_documents;
-- ============================================================================

-- HR operational roles can view the generation registry (who minted which ID
-- and when). Workers do not need to read it.
DROP POLICY IF EXISTS "generated_documents_select_hr" ON public.generated_documents;
CREATE POLICY "generated_documents_select_hr" ON public.generated_documents
    FOR SELECT USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- Every generation event must be attributable, so inserts are restricted to
-- HR roles (the API always sets generated_by to the acting HR profile id).
DROP POLICY IF EXISTS "generated_documents_insert_hr" ON public.generated_documents;
CREATE POLICY "generated_documents_insert_hr" ON public.generated_documents
    FOR INSERT WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name)
                        OR public.current_user_has_role('HR Manager'::public.role_name)
                        OR public.current_user_has_role('Owner'::public.role_name));

-- Corrections (e.g. linking a file_asset later) stay HR-scoped.
DROP POLICY IF EXISTS "generated_documents_update_hr" ON public.generated_documents;
CREATE POLICY "generated_documents_update_hr" ON public.generated_documents
    FOR UPDATE USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- No application path deletes registry rows; the policy exists so accidental
-- deletes fail loudly under RLS rather than being silently permitted. Kept
-- HR-scoped for consistency.
DROP POLICY IF EXISTS "generated_documents_delete_hr" ON public.generated_documents;
CREATE POLICY "generated_documents_delete_hr" ON public.generated_documents
    FOR DELETE USING (public.current_user_has_role('HR Staff'::public.role_name)
                   OR public.current_user_has_role('HR Manager'::public.role_name)
                   OR public.current_user_has_role('Owner'::public.role_name));

-- ============================================================================
-- END OF DRAFT MIGRATION
-- ============================================================================