-- One audited Staff save. Only the authenticated Express handler supplies the actor and validated patch.
create or replace function public.correct_staff_record(p_actor uuid, p_employee uuid, p_patch jsonb, p_ip text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  worker public.employees%rowtype;
  assignment public.deployment%rowtype;
  person public.personal_information%rowtype;
  education public.applicant_educational_background%rowtype;
  job public.applicant_employment_history%rowtype;
  item jsonb;
  ids jsonb := p_patch->'government_identifiers';
  changes jsonb := p_patch->'deployment';
  before_edit jsonb;
  audit jsonb;
begin
  if not exists (
    select 1 from public.profiles p join public.roles r on r.id = p.role_id
    join public.role_permissions rp on rp.role_id = r.id
    where p.id = p_actor and p.status = 'Active' and r.name = 'HR Staff'
      and rp.permission_key = 'workers:manage'
  ) then raise insufficient_privilege; end if;

  select * into strict worker from public.employees where id = p_employee and archived_at is null for update;
  audit := jsonb_build_object('employee_id', worker.id, 'employee_no', worker.employee_no,
    'changed_fields', (
      select jsonb_agg(distinct section || '.' || field)
      from jsonb_each(p_patch) as sections(section, payload)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(payload) = 'array'
        then payload else jsonb_build_array(payload) end) as rows_by_section(data)
      cross join lateral jsonb_object_keys(data) as fields(field)
      where field <> 'id'
    ));

  if p_patch ? 'profile' then
    update public.profiles set
      first_name = coalesce(p_patch #>> '{profile,first_name}', first_name),
      middle_name = case when p_patch->'profile' ? 'middle_name' then p_patch #>> '{profile,middle_name}' else middle_name end,
      last_name = coalesce(p_patch #>> '{profile,last_name}', last_name),
      updated_at = now()
    where id = worker.profile_id;
  end if;

  if p_patch ? 'personal_information' then
    insert into public.personal_information (profile_id) values (worker.profile_id)
      on conflict (profile_id) do nothing;
    select * into strict person from public.personal_information where profile_id = worker.profile_id for update;
    person := jsonb_populate_record(person, p_patch->'personal_information');
    update public.personal_information set
      address = person.address,
      birth_date = person.birth_date,
      birth_place = person.birth_place,
      civil_status = person.civil_status,
      citizenship = person.citizenship,
      religion = person.religion,
      gender = person.gender,
      height = person.height,
      weight = person.weight,
      contact_number = person.contact_number,
      father_name = person.father_name,
      father_occupation = person.father_occupation,
      mother_name = person.mother_name,
      mother_occupation = person.mother_occupation,
      spouse_name = person.spouse_name,
      number_of_children = person.number_of_children,
      spouse_birthdate = person.spouse_birthdate,
      spouse_birthplace = person.spouse_birthplace,
      spouse_occupation = person.spouse_occupation,
      language = person.language,
      emergency_contact = person.emergency_contact,
      emergency_contact_relationship = person.emergency_contact_relationship,
      emergency_contact_number = person.emergency_contact_number,
      emergency_contact_address = person.emergency_contact_address,
      updated_at = now()
    where profile_id = worker.profile_id;
  end if;

  if ids is not null then
    -- The encryption trigger treats NULL as unchanged and an empty string as an explicit clear.
    insert into public.government_identifiers (employee_id) values (worker.id)
      on conflict (employee_id) do nothing;
    update public.government_identifiers set
      sss_number = ids->>'sss_number', pagibig_number = ids->>'pagibig_number',
      philhealth_number = ids->>'philhealth_number', tin_number = ids->>'tin_number', updated_at = now()
    where employee_id = worker.id;
  end if;

  if p_patch ?| array['educational_background', 'employment_history'] then
    perform 1 from public.applicants where id = worker.applicant_id and profile_id = worker.profile_id for share;
    if not found then raise no_data_found; end if;
    for item in select value from jsonb_array_elements(p_patch->'educational_background') loop
      select * into strict education from public.applicant_educational_background
        where id = (item->>'id')::uuid and applicant_id = worker.applicant_id for update;
      education := jsonb_populate_record(education, item);
      update public.applicant_educational_background set
        school = education.school, course = education.course, from_year = education.from_year,
        to_year = education.to_year, graduated = education.graduated, updated_at = now()
      where id = education.id and applicant_id = worker.applicant_id;
    end loop;
    for item in select value from jsonb_array_elements(p_patch->'employment_history') loop
      select * into strict job from public.applicant_employment_history
        where id = (item->>'id')::uuid and applicant_id = worker.applicant_id for update;
      job := jsonb_populate_record(job, item);
      update public.applicant_employment_history set
        company_name = job.company_name, start_date = job.start_date, end_date = job.end_date,
        reason_for_leaving = job.reason_for_leaving, updated_at = now()
      where id = job.id and applicant_id = worker.applicant_id;
    end loop;
  end if;

  if changes is not null then
    select * into strict assignment from public.deployment where employee_id = worker.id
      order by created_at desc, contract_start desc nulls last, id desc limit 1 for update;
    if assignment.id <> (changes->>'id')::uuid then raise no_data_found; end if;
    before_edit := jsonb_build_object('employee_id', worker.id, 'employment_status', worker.employment_status,
      'company_id', assignment.company_id, 'position', assignment.position, 'department', assignment.department,
      'contract_start', assignment.contract_start, 'contract_end', assignment.contract_end, 'hired_at', worker.hired_at);
    assignment := jsonb_populate_record(assignment, changes);
    update public.deployment set company_id = assignment.company_id, position = assignment.position,
      department = assignment.department, contract_start = assignment.contract_start,
      contract_end = assignment.contract_end, updated_at = now() where id = assignment.id;
    update public.employees set
      employment_status = coalesce((changes->>'employment_status')::public.employment_status, employment_status),
      hired_at = case when changes ? 'hired_at' then (changes->>'hired_at')::date else hired_at end,
      updated_at = now() where id = worker.id;
    audit := audit || (changes - 'id');
  end if;

  -- No personal values, history contents or government numbers in the log.
  insert into public.logs (profile_id, module, action, old_values, new_values, ip_address)
    values (p_actor, 'deployment_records', 'Update', before_edit, audit, p_ip);
end;
$$;

revoke all on function public.correct_staff_record(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.correct_staff_record(uuid, uuid, jsonb, text) to service_role;
