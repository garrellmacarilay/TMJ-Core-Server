-- Account deletion: applicants can be deleted, worker records cannot, audit copies are redacted.
-- Design and live application approved by Gar 2026-12-29; applied the same day without a backup, also his decision.
-- Rationale: account-deletion.md in pending-review. Apply before deploying the server code that calls
-- delete_user_account(). Rollback steps are at the end.

-- 1. Files whose owner was deleted. The row outlives the account until the stored file is really gone, so a storage
--    failure can be retried and never leaves a forgotten document behind.
alter table public.file_assets add column delete_requested_at timestamptz;
create index idx_file_assets_delete_requested on public.file_assets (delete_requested_at)
  where delete_requested_at is not null;
-- The server deletes the stored file of every marked row, so browsers must not mark rows or change paths. HR Staff held
-- table-wide INSERT and UPDATE; only the service role and the two SECURITY DEFINER submit functions use them.
revoke insert, update on public.file_assets from anon, authenticated;

-- 2. Worker records must never be hard-deleted (US-3.11, PRD), whichever way the account is deleted: this function, the
--    Supabase dashboard or older server code.
alter table public.employees
  drop constraint employees_profile_id_fkey,
  add constraint employees_profile_id_fkey foreign key (profile_id) references public.profiles(id) on delete restrict;

-- 3. Audit copies: keep who, when, what kind of change and record numbers. Every other value is replaced by its field
--    name. An allow-list, so a field added to the logs later is removed by default.
create function public.redact_log_values(p_values jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_values) = 'object' then (
    select coalesce(jsonb_object_agg(e.key, e.value) filter (where k.keep), '{}'::jsonb)
      || jsonb_build_object('redacted_fields', coalesce(jsonb_agg(e.key order by e.key) filter (where not k.keep), '[]'::jsonb))
    from jsonb_each(p_values) as e
    cross join lateral (select e.key = any (array[
      'applicant_id', 'application_no', 'user_id', 'created_user_id', 'role_id', 'role_name', 'status',
      'document_id', 'supersedes_document_id', 'version_number', 'review_status', 'changed_fields'
    ]) as keep) as k
  ) end;
$$;
revoke all on function public.redact_log_values(jsonb) from public, anon, authenticated;

-- 4. One transaction: permission check, protection check, file marking, deletion, redaction and audit row.
--    The ON DELETE RESTRICT rules on the applicant tables stay: only this function removes those rows, on purpose.
--    SECURITY DEFINER because service_role cannot delete from auth.users. Only the authenticated Express handler
--    may call it, and it supplies the actor.
--    p_bucket is the server's storage bucket, so the photo is only ever looked for where it was stored.
create function public.delete_user_account(p_actor uuid, p_target uuid, p_ip text, p_bucket text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  person         public.profiles%rowtype;
  v_role         text;
  v_staff        boolean;
  v_applicants   uuid[];
  v_applications text[];
  v_files        integer;
begin
  if not exists (
    select 1 from public.profiles p
    join public.role_permissions rp on rp.role_id = p.role_id
    where p.id = p_actor and p.status = 'Active'::public.profile_status and rp.permission_key = 'users:manage'
  ) or p_actor = p_target then raise exception 'Not allowed to delete this account' using errcode = 'TM005'; end if;

  -- FOR UPDATE conflicts with the key-share lock taken by a new upload, application or worker record for this person,
  -- so none can appear between the checks below and the deletion.
  select * into person from public.profiles where id = p_target for update;
  if not found then raise no_data_found; end if;
  select r.name::text into strict v_role from public.roles r where r.id = person.role_id;
  v_staff := v_role in ('HR Staff', 'HR Manager', 'Owner');

  perform 1 from public.applicants where profile_id = p_target for update;
  select coalesce(array_agg(a.id), '{}'), coalesce(array_agg(a.application_no::text), '{}')
    into v_applicants, v_applications from public.applicants a where a.profile_id = p_target;

  -- Also covers a worker record that is linked only through the application.
  if exists (select 1 from public.employees e where e.profile_id = p_target or e.applicant_id = any (v_applicants)) then
    raise exception 'This person has a worker record' using errcode = 'TM004';
  end if;

  -- Uploads are always stored in their owner's folder. HR Staff can edit applicant_documents, so a file from another
  -- folder means someone else's document (or application) was attached to this person: stop rather than destroy it.
  if exists (
    select 1 from public.applicant_documents d join public.file_assets f on f.id = d.file_asset_id
    where d.applicant_id = any (v_applicants) and coalesce(f.storage_path, '') not like 'applicants/' || p_target || '/%'
  ) then raise exception 'The application holds a document from another account' using errcode = 'TM006'; end if;

  -- Files: everything sent with the application, plus applicant uploads that were never submitted.
  -- A file that a worker record also uses is left alone.
  update public.file_assets f
  set delete_requested_at = now(), original_filename = null, updated_at = now()
  where (f.id in (select d.file_asset_id from public.applicant_documents d where d.applicant_id = any (v_applicants))
      or (f.uploaded_by = p_target and f.resource_type = 'applicant_document'))
    and not exists (select 1 from public.employee_requirements q where q.file_asset_id = f.id)
    and not exists (select 1 from public.employee_requirement_submissions s where s.file_asset_id = f.id)
    and not exists (select 1 from public.generated_documents g where g.file_asset_id = f.id);
  get diagnostics v_files = row_count;
  if person.avatar_path is not null then
    insert into public.file_assets (resource_type, storage_provider, bucket, storage_path, delete_requested_at)
    values ('profile_photo', 'b2', p_bucket, person.avatar_path, now());
    v_files := v_files + 1;
  end if;

  delete from public.applicant_documents where applicant_id = any (v_applicants);
  delete from public.applicant_legal_information where applicant_id = any (v_applicants);
  delete from public.applicant_educational_background where applicant_id = any (v_applicants);
  delete from public.applicant_employment_history where applicant_id = any (v_applicants);

  -- Rows about the application, and for a non-staff account also rows about the account itself.
  -- Rows this person wrote about other people are not touched, even if they were staff before.
  update public.logs l
  set old_values = public.redact_log_values(l.old_values),
      new_values = public.redact_log_values(l.new_values),
      ip_address = case when l.profile_id = p_target then null else l.ip_address end,
      updated_at = now()
  where l.old_values->>'applicant_id' = any (v_applicants::text[])
     or l.new_values->>'applicant_id' = any (v_applicants::text[])
     or l.old_values->>'application_no' = any (v_applications)
     or l.new_values->>'application_no' = any (v_applications)
     or (not v_staff and ((l.profile_id = p_target and l.module in ('profiles', 'applicants'))
       or l.old_values->>'user_id' = p_target::text
       or l.new_values->>'user_id' = p_target::text
       or l.new_values->>'created_user_id' = p_target::text));

  -- The on_auth_user_deleted trigger removes the profile, which cascades to the application, personal information,
  -- stage history and notifications. Sessions and linked Facebook identities cascade from auth.users.
  delete from auth.users where id = p_target;
  delete from public.profiles where id = p_target; -- a profile that never had a login

  insert into public.logs (profile_id, module, action, old_values, ip_address) values (
    p_actor, 'user_management', 'Delete'::public.audit_action,
    jsonb_build_object('user_id', p_target, 'role_name', v_role, 'status', person.status,
      'application_nos', to_jsonb(v_applications), 'files_to_delete', v_files)
    || case when v_staff then jsonb_build_object('first_name', person.first_name,
         'middle_name', person.middle_name, 'last_name', person.last_name) else '{}'::jsonb end,
    p_ip);
end;
$$;
revoke all on function public.delete_user_account(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.delete_user_account(uuid, uuid, text, text) to service_role;

-- ROLLBACK (deploy the previous server code first). Deleted accounts and redacted values cannot be restored.
--   drop function public.delete_user_account(uuid, uuid, text, text);
--   drop function public.redact_log_values(jsonb);
--   Finish or export pending rows first: select id, bucket, storage_path from public.file_assets
--     where delete_requested_at is not null;
--   alter table public.file_assets drop column delete_requested_at;  -- also drops the index
--   Optional, and not advised, because they bring back the unsafe behaviour:
--   grant insert, update on public.file_assets to authenticated;
--   alter table public.employees drop constraint employees_profile_id_fkey, add constraint employees_profile_id_fkey
--     foreign key (profile_id) references public.profiles(id) on delete cascade;
