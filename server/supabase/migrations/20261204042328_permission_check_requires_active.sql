-- current_user_has_permission() must require an Active profile, like current_user_has_role() did.
-- TMJ-021..025 moved 53 policies onto it without that condition, so a deactivated HR Staff/Manager/Owner
-- kept database access until their token expired. Restores the earlier behaviour in the one shared function.
-- Rollback: re-create the function without the status condition (see 20261203142225_tmj_020_permission_tables.sql).
create or replace function public.current_user_has_permission(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.role_permissions rp on rp.role_id = p.role_id
    where p.id = (select auth.uid())
      and p.status = 'Active'::public.profile_status
      and rp.permission_key = p_key
  );
$$;
