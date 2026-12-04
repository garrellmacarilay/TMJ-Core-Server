-- public.rls_auto_enable() backs the ensure_rls event trigger (enables RLS on new public tables).
-- Event triggers fire without a caller EXECUTE check, so API roles do not need the grant.
-- Rollback: grant execute on function public.rls_auto_enable() to anon, authenticated, service_role;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated, service_role;
