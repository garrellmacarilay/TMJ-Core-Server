-- TMJ-020: role/permission tables seeded from the approved TMJ-121 matrix
-- (server/src/shared/auth/permissions.ts). Approved and applied by Gar 2026-12-03.
-- Rollback: drop function current_user_has_permission; drop table role_permissions, permissions.

create table if not exists public.permissions (
  key         text primary key,
  description text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.role_permissions (
  role_id        uuid not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (role_id, permission_key)
);

alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;

-- Read-only to signed-in users (the matrix is not sensitive and the UI needs it).
-- No insert/update/delete policy: only migrations / the service role can change it.
drop policy if exists permissions_read on public.permissions;
create policy permissions_read on public.permissions for select to authenticated using (true);
drop policy if exists role_permissions_read on public.role_permissions;
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

revoke all on public.permissions, public.role_permissions from anon, authenticated;
grant select on public.permissions, public.role_permissions to authenticated;

insert into public.permissions (key, description) values
  ('account:self',          'Manage own account'),
  ('analytics:view',        'View analytics dashboards'),
  ('applications:self',     'Submit and track own application'),
  ('applications:review',   'Review and decide applications'),
  ('catalog:manage',        'Manage client/position master lists'),
  ('contracts:extend',      'Extend worker contracts'),
  ('contracts:view',        'View contracts and renewals'),
  ('documents:generate',    'Generate ID, COE and dispatch documents'),
  ('notifications:self',    'Receive own notifications'),
  ('reports:view',          'View reports'),
  ('users:manage',          'Manage user accounts and roles'),
  ('workers:archive',       'Archive and restore worker records'),
  ('workers:manage',        'Create and edit worker records'),
  ('workers:self',          'View own worker dashboard')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, v.perm
from (values
  ('Applicant','applications:self'),
  ('Employee','account:self'), ('Employee','notifications:self'), ('Employee','workers:self'),
  ('HR Staff','account:self'), ('HR Staff','analytics:view'), ('HR Staff','applications:review'),
  ('HR Staff','catalog:manage'), ('HR Staff','contracts:extend'), ('HR Staff','contracts:view'),
  ('HR Staff','documents:generate'), ('HR Staff','notifications:self'),
  ('HR Staff','workers:archive'), ('HR Staff','workers:manage'),
  ('HR Manager','account:self'), ('HR Manager','analytics:view'), ('HR Manager','contracts:extend'),
  ('HR Manager','contracts:view'), ('HR Manager','notifications:self'), ('HR Manager','reports:view'),
  ('HR Manager','users:manage'), ('HR Manager','workers:archive'), ('HR Manager','workers:manage'),
  ('Owner','account:self'), ('Owner','analytics:view'), ('Owner','contracts:view'),
  ('Owner','notifications:self'), ('Owner','reports:view')
) as v(role_name, perm)
join public.roles r on r.name::text = v.role_name
on conflict do nothing;

-- Permission check for RLS policies in TMJ-021..025 (same pattern as current_user_has_role).
create or replace function public.current_user_has_permission(p_key text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.role_permissions rp on rp.role_id = p.role_id
    where p.id = (select auth.uid()) and rp.permission_key = p_key
  );
$$;
revoke all on function public.current_user_has_permission(text) from public, anon;
grant execute on function public.current_user_has_permission(text) to authenticated;
