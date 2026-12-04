-- Employee Excel import (HR Staff only). GOVERNED CHANGE (schema, RBAC, personal data).
-- Design approved by Gar 2026-12-04 (items D1-D7 of PENDING-employee-excel-import). This file is a draft until
-- Gar approves applying it; it was proven in a rolled-back transaction first.
--
-- 1. profiles may exist without a login (imported workers have no account yet).
-- 2. New permission workers:import, granted to HR Staff only.
-- 3. import_employees(): preview or commit a batch, all-or-nothing, upsert by employee_no.

-- 1. Profiles without a login --------------------------------------------------------------------------------
alter table public.profiles drop constraint profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();

-- Real users keep profiles.id = auth.uid(). The old foreign key also deleted the profile when the login was
-- deleted; keep that behaviour so deleting an account still removes its profile.
create or replace function public.delete_profile_with_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.profiles where id = old.id;
  return old;
end;
$$;
revoke all on function public.delete_profile_with_auth_user() from public, anon, authenticated;

create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.delete_profile_with_auth_user();

-- 2. Permission ----------------------------------------------------------------------------------------------
insert into public.permissions (key, description) values
  ('workers:import', 'Bulk-import worker records from an Excel file');

insert into public.role_permissions (role_id, permission_key)
select r.id, 'workers:import'
from public.roles r
where r.name = 'HR Staff'::public.role_name;

-- 3. Import function ------------------------------------------------------------------------------------------
-- p_rows: array of objects with keys row, employee_no, first_name, middle_name, last_name, client_factory,
-- position, department, status, date_hired, contract_start, contract_end, sss, philhealth, pagibig, tin.
-- The server has already checked the file and the ID number formats; this function enforces the rules that
-- need the database (does the factory exist, is the employee archived, dates, duplicates) and writes everything
-- in one transaction. It never deletes. A blank cell leaves a stored value unchanged. Error messages and audit
-- rows never contain government ID values.
create or replace function public.import_employees(
  p_actor    uuid,
  p_rows     jsonb,
  p_commit   boolean,
  p_filename text,
  p_sha256   text,
  p_ip       text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker_role uuid;
  v_n           int;
  i             int;
  r             jsonb;
  v_row         text;
  v_no          text;
  v_seen        text[] := '{}';
  v_errs        jsonb := '[]'::jsonb;
  v_plan        jsonb := '[]'::jsonb;
  v_rowerr      text[];
  v_ids         uuid[];
  v_emp         public.employees%rowtype;
  v_prof        public.profiles%rowtype;
  v_dep         public.deployment%rowtype;
  v_has_dep     boolean;
  v_first       text; v_middle text; v_last text; v_pos text; v_dept text; v_factory text; v_status text;
  v_company     uuid;
  v_hired       date; v_cstart date; v_cend date;
  v_txt         text;
  v_eff_status  text; v_eff_hired date; v_eff_cs date; v_eff_ce date;
  v_changed     jsonb;
  v_old         jsonb;
  v_action      text;
  v_created     int := 0;
  v_updated     int := 0;
  v_unchanged   int := 0;
  v_profile     uuid;
  v_emp_id      uuid;
  p             jsonb;
  v_sss text; v_ph text; v_pi text; v_tin text;
begin
  -- Authorisation, checked here as well as in the route: the actor must be an active profile holding the permission.
  if p_actor is null or not exists (
    select 1
    from public.profiles pr
    join public.role_permissions rp on rp.role_id = pr.role_id
    where pr.id = p_actor
      and pr.status = 'Active'::public.profile_status
      and rp.permission_key = 'workers:import'
  ) then
    raise exception 'Not allowed to import worker records' using errcode = '42501';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Rows must be an array' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_rows);
  if v_n = 0 then raise exception 'The file has no rows' using errcode = '22023'; end if;
  if v_n > 1000 then raise exception 'The file has more than 1000 rows' using errcode = '22023'; end if;

  select id into v_worker_role from public.roles where name = 'Employee'::public.role_name;
  if v_worker_role is null then raise exception 'Employee role is not configured'; end if;

  -- Pass 1: validate every row and decide create / update / unchanged. Nothing is written here.
  for i in 0 .. v_n - 1 loop
    r := p_rows -> i;
    v_row := coalesce(nullif(btrim(r ->> 'row'), ''), (i + 2)::text);
    v_rowerr := '{}';
    v_changed := '{}'::jsonb; v_old := '{}'::jsonb;
    v_no := nullif(btrim(r ->> 'employee_no'), '');

    if v_no is null then
      v_rowerr := v_rowerr || text 'Employee No is required.';
    elsif length(v_no) > 100 then
      v_rowerr := v_rowerr || text 'Employee No is longer than 100 characters.';
    elsif lower(v_no) = any (v_seen) then
      v_rowerr := v_rowerr || text 'Employee No appears more than once in the file.';
    end if;
    if v_no is not null then v_seen := v_seen || lower(v_no); end if;

    v_first   := nullif(btrim(r ->> 'first_name'), '');
    v_middle  := nullif(btrim(r ->> 'middle_name'), '');
    v_last    := nullif(btrim(r ->> 'last_name'), '');
    v_pos     := nullif(btrim(r ->> 'position'), '');
    v_dept    := nullif(btrim(r ->> 'department'), '');
    v_factory := nullif(btrim(r ->> 'client_factory'), '');
    v_status  := nullif(btrim(r ->> 'status'), '');
    v_sss := nullif(btrim(r ->> 'sss'), '');       v_ph := nullif(btrim(r ->> 'philhealth'), '');
    v_pi  := nullif(btrim(r ->> 'pagibig'), '');   v_tin := nullif(btrim(r ->> 'tin'), '');

    if length(coalesce(v_first, '')) > 100 or length(coalesce(v_middle, '')) > 100 or length(coalesce(v_last, '')) > 100 then
      v_rowerr := v_rowerr || text 'A name is longer than 100 characters.';
    end if;
    if length(coalesce(v_pos, '')) > 255 or length(coalesce(v_dept, '')) > 255 then
      v_rowerr := v_rowerr || text 'Position or Department is longer than 255 characters.';
    end if;

    -- Status
    if v_status is not null then
      v_status := case lower(v_status) when 'trainee' then 'Trainee' when 'regular' then 'Regular' else null end;
      if v_status is null then v_rowerr := v_rowerr || text 'Status must be Trainee or Regular.'; end if;
    end if;

    -- Client factory
    v_company := null;
    if v_factory is not null then
      select array_agg(id) into v_ids from public.client_companies where lower(btrim(company_name)) = lower(v_factory);
      if v_ids is null then
        v_rowerr := v_rowerr || text 'Client Factory is not in the client master list.';
      elsif array_length(v_ids, 1) > 1 then
        v_rowerr := v_rowerr || text 'Client Factory matches more than one client; rename the duplicates first.';
      else
        v_company := v_ids[1];
      end if;
    end if;

    -- Dates (yyyy-mm-dd, already normalised by the server)
    v_hired := null; v_cstart := null; v_cend := null;
    foreach v_txt in array array['date_hired', 'contract_start', 'contract_end'] loop
      declare v_val text := nullif(btrim(r ->> v_txt), ''); v_d date;
      begin
        if v_val is not null then
          if v_val !~ '^\d{4}-\d{2}-\d{2}$' then
            v_rowerr := v_rowerr || (case v_txt when 'date_hired' then 'Date Hired' when 'contract_start' then 'Contract Start' else 'Contract End' end || ' is not a valid date.');
          else
            begin
              v_d := v_val::date;
              if v_txt = 'date_hired' then v_hired := v_d;
              elsif v_txt = 'contract_start' then v_cstart := v_d;
              else v_cend := v_d; end if;
            exception when others then
              v_rowerr := v_rowerr || (case v_txt when 'date_hired' then 'Date Hired' when 'contract_start' then 'Contract Start' else 'Contract End' end || ' is not a valid date.');
            end;
          end if;
        end if;
      end;
    end loop;

    -- Existing employee?
    v_emp := null; v_dep := null; v_has_dep := false;
    if v_no is not null then
      select array_agg(id) into v_ids from public.employees where lower(employee_no) = lower(v_no);
      if v_ids is not null and array_length(v_ids, 1) > 1 then
        v_rowerr := v_rowerr || text 'More than one existing employee matches this Employee No.';
      elsif v_ids is not null then
        select * into v_emp from public.employees where id = v_ids[1];
        if v_emp.archived_at is not null then
          v_rowerr := v_rowerr || text 'This employee is archived. Restore the record before importing changes.';
        end if;
        select * into v_dep from public.deployment where employee_id = v_emp.id order by created_at desc limit 1;
        v_has_dep := found;
      end if;
    end if;

    if v_emp.id is null then
      -- create: the fields the single-record form also needs
      if v_first is null or v_last is null then v_rowerr := v_rowerr || text 'First Name and Last Name are required for a new worker.'; end if;
      if v_factory is null then v_rowerr := v_rowerr || text 'Client Factory is required for a new worker.'; end if;
      v_eff_status := coalesce(v_status, 'Trainee');
      v_eff_hired := coalesce(v_hired, case when v_eff_status = 'Regular' then v_cstart end);
      v_eff_cs := v_cstart; v_eff_ce := v_cend;
    else
      v_eff_status := coalesce(v_status, v_emp.employment_status::text);
      v_eff_hired := coalesce(v_hired, v_emp.hired_at);
      v_eff_cs := coalesce(v_cstart, case when v_has_dep then v_dep.contract_start end);
      v_eff_ce := coalesce(v_cend, case when v_has_dep then v_dep.contract_end end);
      if not v_has_dep and v_factory is null and (v_pos is not null or v_dept is not null or v_cstart is not null or v_cend is not null) then
        v_rowerr := v_rowerr || text 'This employee has no deployment yet; Client Factory is required to add one.';
      end if;
    end if;
    if v_eff_status = 'Regular' and v_eff_hired is null then
      v_rowerr := v_rowerr || text 'Date Hired is required for a Regular worker.';
    end if;
    if v_eff_cs is not null and v_eff_ce is not null and v_eff_ce < v_eff_cs then
      v_rowerr := v_rowerr || text 'Contract End is before Contract Start.';
    end if;

    if array_length(v_rowerr, 1) > 0 then
      v_errs := v_errs || (
        select jsonb_agg(jsonb_build_object('row', v_row, 'employee_no', v_no, 'message', m)) from unnest(v_rowerr) m
      );
      continue;
    end if;

    -- Decide the action and the fields that actually change.
    if v_emp.id is null then
      v_action := 'create';
    else
      v_changed := '{}'::jsonb; v_old := '{}'::jsonb;
      select * into v_prof from public.profiles where id = v_emp.profile_id;
      if v_first is not null and v_first is distinct from v_prof.first_name then
        v_changed := v_changed || jsonb_build_object('first_name', v_first);
        v_old := v_old || jsonb_build_object('first_name', v_prof.first_name);
      end if;
      if v_middle is not null and v_middle is distinct from v_prof.middle_name then
        v_changed := v_changed || jsonb_build_object('middle_name', v_middle);
        v_old := v_old || jsonb_build_object('middle_name', v_prof.middle_name);
      end if;
      if v_last is not null and v_last is distinct from v_prof.last_name then
        v_changed := v_changed || jsonb_build_object('last_name', v_last);
        v_old := v_old || jsonb_build_object('last_name', v_prof.last_name);
      end if;
      if v_status is not null and v_status is distinct from v_emp.employment_status::text then
        v_changed := v_changed || jsonb_build_object('employment_status', v_status);
        v_old := v_old || jsonb_build_object('employment_status', v_emp.employment_status);
      end if;
      if v_hired is not null and v_hired is distinct from v_emp.hired_at then
        v_changed := v_changed || jsonb_build_object('hired_at', v_hired);
        v_old := v_old || jsonb_build_object('hired_at', v_emp.hired_at);
      end if;
      if v_company is not null and v_company is distinct from (case when v_has_dep then v_dep.company_id end) then
        v_changed := v_changed || jsonb_build_object('company_id', v_company);
        v_old := v_old || jsonb_build_object('company_id', case when v_has_dep then v_dep.company_id end);
      end if;
      if v_pos is not null and v_pos is distinct from (case when v_has_dep then v_dep.position end) then
        v_changed := v_changed || jsonb_build_object('position', v_pos);
        v_old := v_old || jsonb_build_object('position', case when v_has_dep then v_dep.position end);
      end if;
      if v_dept is not null and v_dept is distinct from (case when v_has_dep then v_dep.department end) then
        v_changed := v_changed || jsonb_build_object('department', v_dept);
        v_old := v_old || jsonb_build_object('department', case when v_has_dep then v_dep.department end);
      end if;
      if v_cstart is not null and v_cstart is distinct from (case when v_has_dep then v_dep.contract_start end) then
        v_changed := v_changed || jsonb_build_object('contract_start', v_cstart);
        v_old := v_old || jsonb_build_object('contract_start', case when v_has_dep then v_dep.contract_start end);
      end if;
      if v_cend is not null and v_cend is distinct from (case when v_has_dep then v_dep.contract_end end) then
        v_changed := v_changed || jsonb_build_object('contract_end', v_cend);
        v_old := v_old || jsonb_build_object('contract_end', case when v_has_dep then v_dep.contract_end end);
      end if;
      -- ID numbers: record which were supplied, never their values.
      if v_sss is not null or v_ph is not null or v_pi is not null or v_tin is not null then
        v_changed := v_changed || jsonb_build_object('government_ids_supplied',
          to_jsonb(array_remove(array[
            case when v_sss is not null then 'sss' end, case when v_ph is not null then 'philhealth' end,
            case when v_pi is not null then 'pagibig' end, case when v_tin is not null then 'tin' end], null)));
      end if;
      v_action := case when v_changed = '{}'::jsonb then 'unchanged' else 'update' end;
    end if;

    v_plan := v_plan || jsonb_build_object(
      'row', v_row, 'employee_no', v_no, 'action', v_action, 'employee_id', v_emp.id, 'profile_id', v_emp.profile_id,
      'has_deployment', v_has_dep, 'deployment_id', case when v_has_dep then v_dep.id end,
      'first_name', v_first, 'middle_name', v_middle, 'last_name', v_last, 'company_id', v_company,
      'position', v_pos, 'department', v_dept, 'status', v_status, 'hired', v_hired, 'cstart', v_cstart, 'cend', v_cend,
      'eff_status', v_eff_status, 'eff_hired', v_eff_hired,
      'sss', v_sss, 'philhealth', v_ph, 'pagibig', v_pi, 'tin', v_tin,
      'changed', v_changed, 'old', v_old
    );
  end loop;

  if jsonb_array_length(v_errs) > 0 then
    return jsonb_build_object('ok', false, 'committed', false, 'errors', v_errs);
  end if;

  for i in 0 .. jsonb_array_length(v_plan) - 1 loop
    p := v_plan -> i;
    if p ->> 'action' = 'create' then v_created := v_created + 1;
    elsif p ->> 'action' = 'update' then v_updated := v_updated + 1;
    else v_unchanged := v_unchanged + 1; end if;
  end loop;

  if not p_commit then
    return jsonb_build_object('ok', true, 'committed', false, 'created', v_created, 'updated', v_updated,
      'unchanged', v_unchanged,
      'rows', (select jsonb_agg(jsonb_build_object('row', x ->> 'row', 'employee_no', x ->> 'employee_no', 'action', x ->> 'action'))
               from jsonb_array_elements(v_plan) x));
  end if;

  -- Pass 2: write everything. Any error here rolls the whole import back.
  for i in 0 .. jsonb_array_length(v_plan) - 1 loop
    p := v_plan -> i;
    v_sss := p ->> 'sss'; v_ph := p ->> 'philhealth'; v_pi := p ->> 'pagibig'; v_tin := p ->> 'tin';

    if p ->> 'action' = 'create' then
      v_profile := gen_random_uuid();
      insert into public.profiles (id, role_id, first_name, middle_name, last_name, status)
      values (v_profile, v_worker_role, p ->> 'first_name', p ->> 'middle_name', p ->> 'last_name', 'Active'::public.profile_status);

      insert into public.employees (profile_id, employee_no, employment_status, hired_at)
      values (v_profile, p ->> 'employee_no', (p ->> 'eff_status')::public.employment_status, (p ->> 'eff_hired')::date)
      returning id into v_emp_id;

      insert into public.deployment (employee_id, company_id, position, department, contract_start, contract_end, status, created_by)
      values (v_emp_id, (p ->> 'company_id')::uuid, coalesce(p ->> 'position', ''), coalesce(p ->> 'department', ''),
              (p ->> 'cstart')::date, (p ->> 'cend')::date, (p ->> 'eff_status')::public.deployment_status, p_actor);

      insert into public.employee_requirements (employee_id, requirement_id)
      select v_emp_id, rq.id from public.requirements rq where rq.active and rq.applies_to in ('Employee', 'Both');

      if v_sss is not null or v_ph is not null or v_pi is not null or v_tin is not null then
        insert into public.government_identifiers (employee_id, sss_number, philhealth_number, pagibig_number, tin_number)
        values (v_emp_id, v_sss, v_ph, v_pi, v_tin);   -- encrypted by the government_identifiers_encrypt_biu trigger
      end if;

      insert into public.logs (profile_id, module, action, new_values, ip_address)
      values (p_actor, 'deployment_records', 'Create'::public.audit_action,
              jsonb_build_object('employee_id', v_emp_id, 'employee_no', p ->> 'employee_no', 'employment_status', p ->> 'eff_status',
                                 'company_id', p ->> 'company_id', 'position', p ->> 'position', 'department', p ->> 'department',
                                 'import', true), p_ip);

    elsif p ->> 'action' = 'update' then
      v_emp_id := (p ->> 'employee_id')::uuid;

      update public.profiles set
        first_name = coalesce(p ->> 'first_name', first_name),
        middle_name = coalesce(p ->> 'middle_name', middle_name),
        last_name = coalesce(p ->> 'last_name', last_name),
        updated_at = now()
      where id = (p ->> 'profile_id')::uuid
        and (p ->> 'first_name' is not null or p ->> 'middle_name' is not null or p ->> 'last_name' is not null);

      update public.employees set
        employment_status = coalesce((p ->> 'status')::public.employment_status, employment_status),
        hired_at = coalesce((p ->> 'hired')::date, hired_at),
        updated_at = now()
      where id = v_emp_id and (p ->> 'status' is not null or p ->> 'hired' is not null);

      if (p ->> 'has_deployment')::boolean then
        update public.deployment set
          company_id = coalesce((p ->> 'company_id')::uuid, company_id),
          position = coalesce(p ->> 'position', position),
          department = coalesce(p ->> 'department', department),
          contract_start = coalesce((p ->> 'cstart')::date, contract_start),
          contract_end = coalesce((p ->> 'cend')::date, contract_end),
          status = case when p ->> 'status' is not null and status <> 'Ended'::public.deployment_status
                        then (p ->> 'status')::public.deployment_status else status end,
          updated_at = now()
        where id = (p ->> 'deployment_id')::uuid;
      elsif p ->> 'company_id' is not null then
        insert into public.deployment (employee_id, company_id, position, department, contract_start, contract_end, status, created_by)
        values (v_emp_id, (p ->> 'company_id')::uuid, coalesce(p ->> 'position', ''), coalesce(p ->> 'department', ''),
                (p ->> 'cstart')::date, (p ->> 'cend')::date, (p ->> 'eff_status')::public.deployment_status, p_actor);
      end if;

      if v_sss is not null or v_ph is not null or v_pi is not null or v_tin is not null then
        if exists (select 1 from public.government_identifiers where employee_id = v_emp_id) then
          update public.government_identifiers set
            sss_number = coalesce(v_sss, sss_number), philhealth_number = coalesce(v_ph, philhealth_number),
            pagibig_number = coalesce(v_pi, pagibig_number), tin_number = coalesce(v_tin, tin_number),
            updated_at = now()
          where employee_id = v_emp_id;
        else
          insert into public.government_identifiers (employee_id, sss_number, philhealth_number, pagibig_number, tin_number)
          values (v_emp_id, v_sss, v_ph, v_pi, v_tin);
        end if;
      end if;

      insert into public.logs (profile_id, module, action, old_values, new_values, ip_address)
      values (p_actor, 'deployment_records', 'Update'::public.audit_action,
              (p -> 'old') || jsonb_build_object('employee_no', p ->> 'employee_no'),
              (p -> 'changed') || jsonb_build_object('employee_no', p ->> 'employee_no', 'import', true), p_ip);
    end if;
  end loop;

  insert into public.logs (profile_id, module, action, new_values, ip_address)
  values (p_actor, 'employee_import', 'Create'::public.audit_action,
          jsonb_build_object('filename', left(coalesce(p_filename, ''), 255), 'sha256', p_sha256, 'rows', v_n,
                             'created', v_created, 'updated', v_updated, 'unchanged', v_unchanged), p_ip);

  return jsonb_build_object('ok', true, 'committed', true, 'created', v_created, 'updated', v_updated, 'unchanged', v_unchanged);
end;
$$;

revoke all on function public.import_employees(uuid, jsonb, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.import_employees(uuid, jsonb, boolean, text, text, text) to service_role;
