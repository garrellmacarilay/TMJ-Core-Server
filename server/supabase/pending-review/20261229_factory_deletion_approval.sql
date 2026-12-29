-- DRAFT, NOT APPLIED (governed: schema + RBAC). Design approved by Gar 2026-12-29; applying it needs a separate OK.
-- TMJ-123: HR Staff request factory deletion, HR Manager approves, rejects or deletes. Deleting archives the row.
-- Apply before deploying the server code that selects these columns. Rollback steps are at the end.

alter table public.client_companies
  add column deletion_requested_at timestamptz,
  add column deletion_requested_by uuid references public.profiles(id) on delete set null,
  add column deletion_reason       varchar(500),
  add column archived_at           timestamptz,
  add column archived_by           uuid references public.profiles(id) on delete set null;

insert into public.permissions (key, description) values
  ('catalog:approve', 'Approve, reject or perform client factory deletion')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, 'catalog:approve'
from public.roles r
where r.name = 'HR Manager'::public.role_name
on conflict (role_id, permission_key) do nothing;

-- Staff held table-wide INSERT/UPDATE, which would let them set archived_at directly and skip approval.
revoke insert, update on public.client_companies from authenticated;
grant insert (company_name, manager_name, address, contact_person, contact_number),
      update (company_name, manager_name, address, contact_person, contact_number)
  on public.client_companies to authenticated;
alter policy "client_companies_update_staff" on public.client_companies
  using (public.current_user_has_permission('catalog:manage') and archived_at is null);

-- Every deletion step: permission check, row lock, change and audit row in one transaction.
-- Only the authenticated Express handler supplies the actor.
create function public.manage_factory_deletion(p_actor uuid, p_company uuid, p_action text, p_reason text, p_ip text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  factory  public.client_companies%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
  v_needed text := case
    when p_action in ('request', 'cancel') then 'catalog:manage'
    when p_action in ('approve', 'reject', 'delete') then 'catalog:approve'
  end;
begin
  if v_needed is null then
    raise exception 'Unknown factory deletion action' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    join public.role_permissions rp on rp.role_id = p.role_id
    where p.id = p_actor and p.status = 'Active'::public.profile_status and rp.permission_key = v_needed
  ) then raise insufficient_privilege; end if;
  if p_action in ('request', 'delete') and (v_reason is null or length(v_reason) > 500) then
    raise exception 'A reason of up to 500 characters is required' using errcode = '22023';
  end if;

  -- FOR UPDATE conflicts with the key-share lock taken by a new assignment, so the worker check below cannot be raced.
  select * into factory from public.client_companies where id = p_company and archived_at is null for update;
  if not found then raise no_data_found; end if;

  if (p_action = 'request' and factory.deletion_requested_at is not null)
    or (p_action in ('cancel', 'approve', 'reject') and factory.deletion_requested_at is null) then
    raise exception 'The deletion request has changed' using errcode = 'TM002';
  end if;
  if p_action in ('request', 'approve', 'delete') and exists (
    select 1 from public.deployment d where d.company_id = p_company and d.status <> 'Ended'::public.deployment_status
  ) then
    raise exception 'The factory still has active workers' using errcode = 'TM001';
  end if;

  if p_action = 'request' then
    update public.client_companies set deletion_requested_at = now(), deletion_requested_by = p_actor,
      deletion_reason = v_reason, updated_at = now() where id = p_company;
  elsif p_action in ('cancel', 'reject') then
    update public.client_companies set deletion_requested_at = null, deletion_requested_by = null,
      deletion_reason = null, updated_at = now() where id = p_company;
  else
    update public.client_companies set archived_at = now(), archived_by = p_actor,
      deletion_reason = case when p_action = 'delete' then v_reason else deletion_reason end,
      updated_at = now() where id = p_company;
  end if;

  insert into public.logs (profile_id, module, action, old_values, new_values, ip_address) values (
    p_actor, 'client_companies',
    (case when p_action in ('approve', 'delete') then 'Delete' else 'Update' end)::public.audit_action,
    jsonb_build_object('id', factory.id, 'company_name', factory.company_name,
      'deletion_requested_by', factory.deletion_requested_by, 'deletion_reason', factory.deletion_reason),
    jsonb_build_object('id', factory.id, 'company_name', factory.company_name, 'deletion_action', p_action,
      'reason', case when p_action in ('request', 'delete') then v_reason else factory.deletion_reason end),
    p_ip);
end;
$$;
revoke all on function public.manage_factory_deletion(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.manage_factory_deletion(uuid, uuid, text, text, text) to service_role;

-- One guard for create, edit, staff correction and import. SECURITY DEFINER because HR Managers assign workers
-- but have no UPDATE policy on client_companies, which a row lock needs.
create function public.block_deleted_factory_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_archived timestamptz;
begin
  if tg_op = 'UPDATE' and new.company_id = old.company_id
    and not (old.status = 'Ended'::public.deployment_status and new.status <> 'Ended'::public.deployment_status) then
    return new; -- History at a deleted factory stays editable.
  end if;
  select archived_at into v_archived from public.client_companies where id = new.company_id for key share;
  if v_archived is not null then
    raise exception 'This factory has been deleted. Choose another factory.' using errcode = 'TM003';
  end if;
  return new;
end;
$$;
revoke all on function public.block_deleted_factory_assignment() from public, anon, authenticated;
create trigger deployment_block_deleted_factory
  before insert or update of company_id, status on public.deployment
  for each row execute function public.block_deleted_factory_assignment();

-- Excel import looks factories up by name: skip deleted ones. Patches the one lookup line and fails if it moved.
do $$
declare
  v_old constant text := 'from public.client_companies where lower(btrim(company_name)) = lower(v_factory);';
  v_new constant text := 'from public.client_companies where archived_at is null and lower(btrim(company_name)) = lower(v_factory);';
  v_def text := pg_get_functiondef('public.import_employees(uuid, jsonb, boolean, text, text, text)'::regprocedure);
begin
  if (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) then
    raise exception 'import_employees factory lookup not found exactly once';
  end if;
  execute replace(v_def, v_old, v_new);
end $$;

-- ROLLBACK (export the rows with archived_at set first: the previous server code shows deleted factories again;
-- then deploy that code):
--   drop trigger deployment_block_deleted_factory on public.deployment;
--   drop function public.block_deleted_factory_assignment();
--   drop function public.manage_factory_deletion(uuid, uuid, text, text, text);
--   re-run only the import_employees function from 20261204083532_employee_excel_import.sql;
--   alter policy "client_companies_update_staff" on public.client_companies
--     using (public.current_user_has_permission('catalog:manage'));
--   grant insert, update on public.client_companies to authenticated;
--   delete from public.role_permissions where permission_key = 'catalog:approve';
--   delete from public.permissions where key = 'catalog:approve';
--   Dropping the five columns is optional and loses who deleted what and why.
