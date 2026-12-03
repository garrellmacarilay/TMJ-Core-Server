-- TMJ-021..025 Phase B: move RLS from role names to permissions. Approved and applied by Gar 2026-12-03.
-- Adds workers:view, audit:view, workers:details; rewrites 53 policies (behavior-preserving, verified).
-- Rollback: re-point each policy at current_user_has_role(...) per migration 00001 / TMJ-121.

insert into public.permissions (key, description) values
  ('workers:view',    'Read worker, deployment and catalog records'),
  ('audit:view',      'Read audit logs'),
  ('workers:details', 'Edit worker personal details, IDs, education, employment history and files')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, v.perm from (values
  ('HR Staff','workers:view'), ('HR Manager','workers:view'), ('Owner','workers:view'),
  ('HR Staff','audit:view'),   ('HR Manager','audit:view'),
  ('HR Staff','workers:details')
) as v(role_name, perm)
join public.roles r on r.name::text = v.role_name
on conflict do nothing;

do $$
declare
  pol record; perm text; rs text; new_using text; new_check text; stmt text;
  run_re constant text := '(current_user_has_role\(''[A-Za-z ]+''::role_name\)(\s+OR\s+)?)+';
  n int := 0;
begin
  for pol in
    select tablename t, policyname p, cmd, qual, with_check from pg_policies
    where schemaname = 'public'
      and (coalesce(qual,'') || coalesce(with_check,'')) like '%current_user_has_role%'
  loop
    select string_agg(distinct x[1], '+' order by x[1]) into rs
    from regexp_matches(coalesce(pol.qual,'') || ' ' || coalesce(pol.with_check,''), 'current_user_has_role\(''([A-Za-z ]+)''', 'g') x;

    perm := case
      when rs = 'HR Manager+HR Staff+Owner' then 'workers:view'
      when rs = 'HR Manager+HR Staff' and pol.t = 'logs' then 'audit:view'
      when rs = 'HR Manager+HR Staff' and pol.t = 'deployment_contract_extensions' and pol.cmd = 'INSERT' then 'contracts:extend'
      when rs = 'HR Manager+HR Staff' then 'workers:manage'          -- includes profiles identity update
      when rs = 'HR Staff' and pol.t like 'applicant%' then 'applications:review'
      when rs = 'HR Staff' and pol.t in ('client_companies','positions') then 'catalog:manage'
      when rs = 'HR Staff' and pol.t = 'generated_documents' then 'documents:generate'
      when rs = 'HR Staff' and pol.t in ('personal_information','government_identifiers','educational_background','employment_history','file_assets') then 'workers:details'
    end;
    if perm is null then
      raise exception 'Unmapped policy % on % (roles: %)', pol.p, pol.t, rs;
    end if;

    new_using := regexp_replace(pol.qual,       run_re, format('public.current_user_has_permission(%L)', perm), 'g');
    new_check := regexp_replace(pol.with_check, run_re, format('public.current_user_has_permission(%L)', perm), 'g');
    stmt := format('alter policy %I on public.%I', pol.p, pol.t)
         || case when pol.qual       is not null then ' using (' || new_using || ')' else '' end
         || case when pol.with_check is not null then ' with check (' || new_check || ')' else '' end;
    execute stmt;
    n := n + 1;
  end loop;
  raise notice 'rewrote % policies', n;   -- 53 policies
end $$;
