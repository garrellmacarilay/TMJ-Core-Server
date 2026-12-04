-- HR's application-correction path (applicant.service.ts updateApplicationData) inserts and deletes rows, but only
-- UPDATE had been granted (TMJ-121), so adding a row failed and removing one failed silently.
-- Applied to project TMJ_Core on 2026-12-04 after approval by Gar. Guarded by the same permission as the existing
-- UPDATE policies (applications:review, HR Staff only). Legal-information rows are never deleted by HR.
-- Rollback: drop the five policies, then revoke insert (all three tables) and delete (the two child tables) from authenticated.
grant insert on public.applicant_legal_information, public.applicant_educational_background, public.applicant_employment_history to authenticated;
grant delete on public.applicant_educational_background, public.applicant_employment_history to authenticated;

create policy applicant_legal_information_insert_staff on public.applicant_legal_information
  for insert to authenticated with check (public.current_user_has_permission('applications:review'));
create policy applicant_education_insert_staff on public.applicant_educational_background
  for insert to authenticated with check (public.current_user_has_permission('applications:review'));
create policy applicant_employment_insert_staff on public.applicant_employment_history
  for insert to authenticated with check (public.current_user_has_permission('applications:review'));
create policy applicant_education_delete_staff on public.applicant_educational_background
  for delete to authenticated using (public.current_user_has_permission('applications:review'));
create policy applicant_employment_delete_staff on public.applicant_employment_history
  for delete to authenticated using (public.current_user_has_permission('applications:review'));
