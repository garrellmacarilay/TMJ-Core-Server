-- Check for 2026-12-29-account-deletion.sql. Run on a TEST database that has every migration plus the draft.
-- NEVER run it on the shared database. All people here are invented. It rolls itself back and stops at the first failure.
begin;

create function pg_temp.new_person(p_id uuid, p_first text, p_role public.role_name) returns void language sql as $$
  insert into auth.users (id, email, raw_user_meta_data) values
    (p_id, p_first || '@example.test', jsonb_build_object('first_name', p_first, 'last_name', p_first || '-surname'));
  update public.profiles set role_id = (select id from public.roles where name = p_role) where id = p_id;
$$;

-- An application with every kind of child row, including a replaced document.
create function pg_temp.new_application(p_profile uuid, p_applicant uuid, p_no text) returns void language plpgsql as $$
declare v_req uuid; v_category public.category_type; v_file uuid; v_doc uuid; v_prev uuid;
begin
  insert into public.applicants (id, profile_id, application_no, status, date_applied)
    values (p_applicant, p_profile, p_no, 'Approved', current_date);
  insert into public.personal_information (profile_id, address) values (p_profile, 'address of ' || p_no);
  insert into public.applicant_legal_information (applicant_id, sss_number) values (p_applicant, 'SSS-' || p_no);
  insert into public.applicant_educational_background (applicant_id, level, school)
    values (p_applicant, (enum_range(null::public.education_level))[1], 'School');
  insert into public.applicant_employment_history (applicant_id, company_name) values (p_applicant, 'Old employer');
  insert into public.applicant_stage_history (applicant_id, stage, created_by) values (p_applicant, 'Applied', p_profile);
  insert into public.notifications (receiver_id, title, message, type) values (p_profile, 'T', 'M', 'Approval');
  select r.id, c.type into v_req, v_category from public.requirements r join public.categories c on c.id = r.category_id limit 1;
  for i in 1..2 loop
    insert into public.file_assets (uploaded_by, original_filename, bucket, storage_path, storage_provider, resource_type)
      values (p_profile, p_no || '.pdf', 'b', 'applicants/' || p_profile || '/doc/' || i, 'b2', 'applicant_document') returning id into v_file;
    insert into public.applicant_documents (applicant_id, requirement_id, file_asset_id, category, document_name,
        original_filename, version_number, is_current, review_status, supersedes_document_id)
      values (p_applicant, v_req, v_file, v_category, 'Doc', p_no || '.pdf', i, i = 2,
        (case when i = 2 then 'Submitted' else 'Superseded' end)::public.document_review_status, v_prev) returning id into v_doc;
    v_prev := v_doc;
  end loop;
end $$;

-- Runs a deletion and returns the error code, or 'ok'. A failed call leaves nothing behind.
create function pg_temp.try_delete(p_actor uuid, p_target uuid) returns text language plpgsql as $$
begin
  perform public.delete_user_account(p_actor, p_target, '10.0.0.9', 'main');
  return 'ok';
exception when others then return sqlstate;
end $$;

do $$
declare
  manager uuid := '00000000-0000-4000-8000-000000000001';
  staff   uuid := '00000000-0000-4000-8000-000000000002'; -- extended a contract
  staff2  uuid := '00000000-0000-4000-8000-000000000003';
  ana     uuid := '00000000-0000-4000-8000-00000000000a'; ana_app uuid := '00000000-0000-4000-8000-0000000000aa';
  ben     uuid := '00000000-0000-4000-8000-00000000000b'; ben_app uuid := '00000000-0000-4000-8000-0000000000bb';
  wes     uuid := '00000000-0000-4000-8000-00000000000c'; wes_emp uuid := '00000000-0000-4000-8000-0000000000cc';
  lia     uuid := '00000000-0000-4000-8000-00000000000d'; lia_app uuid := '00000000-0000-4000-8000-0000000000dd'; -- worker via applicant_id
  imp     uuid := '00000000-0000-4000-8000-00000000000e';
  exstaff uuid := '00000000-0000-4000-8000-00000000000f'; -- was staff, now has the Applicant role
  cal     uuid := '00000000-0000-4000-8000-000000000010'; cal_app uuid := '00000000-0000-4000-8000-0000000000c1';
  idle    uuid := '00000000-0000-4000-8000-000000000011'; -- deactivated manager
  v_company uuid; v_deployment uuid; v_req uuid; v_file uuid; v_emp_req uuid; v_logs_before bigint; v_ben_before text; v_code text; v_row record;
begin
  perform pg_temp.new_person(manager, 'Manager', 'HR Manager');
  perform pg_temp.new_person(staff, 'Staff', 'HR Staff');
  perform pg_temp.new_person(staff2, 'Stafftwo', 'HR Staff');
  perform pg_temp.new_person(ana, 'Ana', 'Applicant');
  perform pg_temp.new_person(ben, 'Ben', 'Applicant');
  perform pg_temp.new_person(wes, 'Wes', 'Employee');
  perform pg_temp.new_person(lia, 'Lia', 'Applicant');
  perform pg_temp.new_person(exstaff, 'Exstaff', 'Applicant');
  perform pg_temp.new_person(cal, 'Cal', 'Applicant');
  perform pg_temp.new_person(idle, 'Idle', 'HR Manager');
  update public.profiles set status = 'Inactive' where id = idle;
  perform pg_temp.new_application(ana, ana_app, 'APP-ANA');
  perform pg_temp.new_application(cal, cal_app, 'APP-CAL');
  perform pg_temp.new_application(ben, ben_app, 'APP-BEN');
  perform pg_temp.new_application(lia, lia_app, 'APP-LIA');
  update public.profiles set avatar_path = 'avatars/' || id || '/photo/p.png' where id in (ana, staff);
  insert into public.file_assets (uploaded_by, original_filename, storage_path, storage_provider, resource_type)
    values (ana, 'never-submitted.pdf', 'applicants/' || ana || '/doc/orphan', 'b2', 'applicant_document');

  -- Worker with a requirement file and a contract extension; a second worker linked only through applicant_id.
  insert into public.client_companies (company_name) values ('Factory') returning id into v_company;
  insert into public.employees (id, profile_id, employee_no, employment_status)
    values (wes_emp, wes, 'T-1', (enum_range(null::public.employment_status))[1]);
  insert into public.deployment (employee_id, company_id, contract_end) values (wes_emp, v_company, current_date) returning id into v_deployment;
  insert into public.deployment_contract_extensions (deployment_id, previous_contract_end, new_contract_end, reason, extended_by)
    values (v_deployment, current_date, current_date + 30, 'r', staff);
  select id into v_req from public.requirements limit 1;
  insert into public.file_assets (uploaded_by, original_filename, storage_path, storage_provider, resource_type)
    values (staff2, 'worker.pdf', 'workers/x', 'b2', 'document') returning id into v_file;
  insert into public.employee_requirements (employee_id, requirement_id, file_asset_id, status)
    values (wes_emp, v_req, v_file, 'Submitted') returning id into v_emp_req;
  insert into public.employee_requirement_submissions (employee_requirement_id, file_asset_id) values (v_emp_req, v_file);
  insert into public.profiles (id, role_id, first_name, last_name) select imp, id, 'Imp', 'Orted' from public.roles where name = 'Employee';
  insert into public.employees (profile_id, applicant_id, employee_no, employment_status)
    values (imp, lia_app, 'T-2', (enum_range(null::public.employment_status))[1]);

  insert into public.logs (profile_id, module, action, old_values, new_values, ip_address) values
    (staff, 'applications', 'Update', jsonb_build_object('applicant_id', ana_app, 'application_no', 'APP-ANA',
       'profile', jsonb_build_object('first_name', 'Ana'), 'personal_information', jsonb_build_object('address', 'ana-secret')),
       jsonb_build_object('applicant_id', ana_app, 'application_no', 'APP-ANA', 'status', 'Approved', 'remarks', 'ana-secret'), '10.0.0.1'),
    (staff, 'applications', 'Update', jsonb_build_object('application_no', 'APP-ANA', 'rejection_reason', 'ana-secret'), null, '10.0.0.1'),
    (manager, 'user_management', 'Update', jsonb_build_object('first_name', 'Ana'),
       jsonb_build_object('user_id', ana, 'first_name', 'ana-secret'), '10.0.0.2'),
    (manager, 'user_management', 'Create', null, jsonb_build_object('created_user_id', ana, 'email', 'ana-secret'), '10.0.0.2'),
    (ana, 'profiles', 'Update', jsonb_build_object('last_name', 'ana-secret'), null, '10.0.0.3'),
    (exstaff, 'deployment_records', 'Update', jsonb_build_object('employee_id', wes_emp, 'contract_end', 'worker-kept'), null, '10.0.0.5'),
    (exstaff, 'profiles', 'Update', jsonb_build_object('last_name', 'exstaff-secret'), null, '10.0.0.6'),
    (staff2, 'applications', 'Update', jsonb_build_object('applicant_id', ben_app, 'personal_information', 'ben-kept'), null, '10.0.0.4');
  select count(*) into v_logs_before from public.logs;

  -- The problem: the plain cascade is refused for an applicant.
  begin
    delete from auth.users where id = ana;
    raise exception 'FAIL: the plain cascade should be blocked by RESTRICT';
  exception when foreign_key_violation or restrict_violation then null;
  end;

  -- A worker record with nothing else attached cannot be erased through the profile either (dashboard, old server code).
  begin
    delete from public.profiles where id = imp;
    raise exception 'FAIL: deleting the profile must not erase a worker record';
  exception when foreign_key_violation or restrict_violation then null;
  end;

  -- Refusals leave everything in place.
  assert pg_temp.try_delete(staff, ana) = 'TM005', 'HR Staff may not delete accounts';
  assert pg_temp.try_delete(idle, ana) = 'TM005', 'a deactivated manager may not delete accounts';
  assert pg_temp.try_delete(manager, manager) = 'TM005', 'nobody deletes their own account';
  assert pg_temp.try_delete(manager, gen_random_uuid()) = 'P0002', 'unknown account';
  assert pg_temp.try_delete(manager, wes) = 'TM004', 'a worker record is protected';
  assert pg_temp.try_delete(manager, lia) = 'TM004', 'a worker record linked through the application is protected';
  v_code := pg_temp.try_delete(manager, staff);
  assert v_code in ('23503', '23001'), 'staff who extended a contract stay, got ' || v_code;
  assert (select count(*) from public.file_assets where delete_requested_at is not null) = 0, 'a refused deletion must not mark files';
  assert (select count(*) from auth.users where id in (wes, lia, staff, ana)) = 4, 'refused accounts stay';
  assert (select count(*) from public.logs) = v_logs_before, 'refusals write no log';

  -- Another applicant's document attached to this application stops the deletion.
  update public.applicant_documents set applicant_id = ana_app where applicant_id = ben_app and not is_current;
  assert pg_temp.try_delete(manager, ana) = 'TM006', 'a document from another account must stop the deletion';
  update public.applicant_documents d set applicant_id = ben_app from public.file_assets f
    where f.id = d.file_asset_id and d.applicant_id = ana_app and f.storage_path like 'applicants/' || ben || '/%';

  -- An applicant with documents can be deleted.
  select md5(string_agg(l::text, '|' order by l.id)) into v_ben_before from public.logs l where l.old_values->>'applicant_id' = ben_app::text;
  v_code := pg_temp.try_delete(manager, ana);
  assert v_code = 'ok', 'applicant deletion failed: ' || v_code;
  assert not exists (select 1 from auth.users where id = ana) and not exists (select 1 from public.profiles where id = ana), 'account gone';
  assert not exists (select 1 from public.applicants where id = ana_app), 'application gone';
  assert (select count(*) from public.applicant_documents where applicant_id = ana_app)
       + (select count(*) from public.applicant_legal_information where applicant_id = ana_app)
       + (select count(*) from public.applicant_educational_background where applicant_id = ana_app)
       + (select count(*) from public.applicant_employment_history where applicant_id = ana_app)
       + (select count(*) from public.applicant_stage_history where applicant_id = ana_app)
       + (select count(*) from public.personal_information where profile_id = ana)
       + (select count(*) from public.notifications where receiver_id = ana) = 0, 'every application row gone';

  -- Files: two documents, one unsubmitted upload and the photo wait for storage cleanup, without their file names.
  assert (select count(*) from public.file_assets where delete_requested_at is not null) = 4, 'four files queued';
  assert (select count(*) from public.file_assets where delete_requested_at is not null
    and (storage_path not like '%' || ana || '/%' or original_filename is not null or uploaded_by is not null)) = 0, 'only Ana''s files, no names';

  assert (select bucket from public.file_assets where resource_type = 'profile_photo') = 'main', 'the photo remembers its bucket';

  -- Audit: no row lost, personal values gone, structure kept, other people untouched.
  assert (select count(*) from public.logs) = v_logs_before + 1, 'no log row is erased';
  assert not exists (select 1 from public.logs where concat(old_values, new_values) ~* 'ana-secret|"Ana|Ana-surname'), 'no personal values left';
  assert not exists (select 1 from public.logs where ip_address = '10.0.0.3'), 'the applicant''s IP is gone';
  assert (select count(*) from public.logs where ip_address in ('10.0.0.1', '10.0.0.2')) = 4, 'staff IPs stay';
  select * into v_row from public.logs where new_values->>'status' = 'Approved' and new_values->>'application_no' = 'APP-ANA';
  assert v_row.profile_id = staff and v_row.new_values->'redacted_fields' = '["remarks"]'::jsonb
    and v_row.old_values->'redacted_fields' = '["personal_information", "profile"]'::jsonb, 'who, what and field names stay';
  select * into v_row from public.logs where module = 'user_management' and action = 'Delete';
  assert v_row.profile_id = manager and v_row.old_values->'application_nos' = '["APP-ANA"]'::jsonb
    and (v_row.old_values->>'files_to_delete')::int = 4 and not v_row.old_values ? 'last_name', 'deletion is recorded without the name';
  assert v_ben_before = (select md5(string_agg(l::text, '|' order by l.id)) from public.logs l
    where l.old_values->>'applicant_id' = ben_app::text), 'another applicant''s log is untouched';
  assert (select count(*) from public.applicant_documents where applicant_id = ben_app) = 2, 'another applicant is untouched';

  -- Protected worker data is all still there.
  assert (select count(*) from public.employees where id = wes_emp) = 1 and (select count(*) from public.deployment where id = v_deployment) = 1
    and (select count(*) from public.employee_requirement_submissions where file_asset_id = v_file) = 1
    and (select delete_requested_at is null and original_filename = 'worker.pdf' from public.file_assets where id = v_file), 'worker record intact';

  -- Files a worker record uses are never queued, one kind of link at a time (Cal's two documents and a loose upload).
  update public.employee_requirements set file_asset_id = (select file_asset_id from public.applicant_documents where applicant_id = cal_app and is_current)
    where id = v_emp_req;
  insert into public.employee_requirement_submissions (employee_requirement_id, file_asset_id, version_number, is_current)
    select v_emp_req, file_asset_id, 2, false from public.applicant_documents where applicant_id = cal_app and not is_current;
  with loose as (insert into public.file_assets (uploaded_by, original_filename, storage_path, storage_provider, resource_type)
      values (cal, 'coe.pdf', 'applicants/' || cal || '/doc/coe', 'b2', 'applicant_document') returning id)
    insert into public.generated_documents (employee_id, file_asset_id, document_type) select wes_emp, id, 'COE' from loose;
  assert pg_temp.try_delete(manager, cal) = 'ok', 'an applicant whose files a worker record uses can be deleted';
  assert (select count(*) from public.file_assets where storage_path like 'applicants/' || cal || '/%' and delete_requested_at is null) = 3, 'files a worker record uses are kept';

  -- A former staff member: their own details go, their work on other people's records stays.
  assert pg_temp.try_delete(manager, exstaff) = 'ok', 'former staff can be deleted';
  assert (select old_values->>'contract_end' = 'worker-kept' and ip_address = '10.0.0.5' from public.logs where old_values->>'employee_id' = wes_emp::text), 'worker history written by former staff stays';
  assert not exists (select 1 from public.logs where concat(old_values, new_values) like '%exstaff-secret%'), 'their own details go';

  -- Staff accounts still delete; what they did, their name and files they uploaded for workers stay.
  assert pg_temp.try_delete(manager, staff2) = 'ok', 'staff without protected links can be deleted';
  assert (select old_values->>'personal_information' from public.logs where old_values->>'applicant_id' = ben_app::text) = 'ben-kept', 'staff work is not redacted';
  assert exists (select 1 from public.logs where action = 'Delete' and old_values->>'last_name' = 'Stafftwo-surname'), 'staff name is recorded';
  assert (select delete_requested_at is null from public.file_assets where id = v_file), 'worker file survives its uploader';

  -- The guard rails stay on, and browsers cannot call the functions.
  assert (select count(*) from pg_constraint where contype = 'f' and confrelid = 'public.applicants'::regclass and confdeltype = 'r') = 4, 'RESTRICT rules stay';
  assert not has_table_privilege('authenticated', 'public.file_assets', 'insert') and not has_any_column_privilege('authenticated', 'public.file_assets', 'insert, update')
    and not has_any_column_privilege('anon', 'public.file_assets', 'insert, update'), 'browsers cannot mark files or change their paths';
  assert has_table_privilege('authenticated', 'public.file_assets', 'select') and has_table_privilege('service_role', 'public.file_assets', 'insert, update, delete'), 'reading and the server still work';
  assert not has_function_privilege('authenticated', 'public.delete_user_account(uuid, uuid, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.delete_user_account(uuid, uuid, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.redact_log_values(jsonb)', 'execute')
    and has_function_privilege('service_role', 'public.delete_user_account(uuid, uuid, text, text)', 'execute'), 'service role only';
  raise notice 'account deletion: all checks passed';
end $$;

rollback;
