-- Government ID encryption, Phase 5: signed-in users can no longer read the ID columns directly.
-- Applied to project TMJ_Core on 2026-12-04 after approval by Gar. Phase 4 (backfill) was a no-op: both tables had 0 rows.
-- `authenticated` held a table-level SELECT, so a column-level revoke would have done nothing: revoke the table
-- grant and give back only the harmless columns. Reads go through get_government_identifiers() and
-- get_applicant_legal_information(). service_role and the SECURITY DEFINER functions are unaffected.
-- Rollback: grant select on public.government_identifiers, public.applicant_legal_information to authenticated;
revoke select on public.government_identifiers, public.applicant_legal_information from authenticated;

grant select (id, employee_id, created_at, updated_at) on public.government_identifiers to authenticated;
grant select (id, applicant_id, created_at, updated_at) on public.applicant_legal_information to authenticated;
