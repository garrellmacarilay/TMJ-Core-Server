-- TMJ-121: harden the role predicate used by every public-table RLS policy.
-- This is forward-only and must be validated on a Supabase development branch
-- before production rollout.

CREATE OR REPLACE FUNCTION public.current_user_has_role(target_role public.role_name)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles AS profile
        JOIN public.roles AS role ON role.id = profile.role_id
        WHERE profile.id = (SELECT auth.uid())
          AND profile.status = 'Active'::public.profile_status
          AND role.name = target_role
    );
$$;

REVOKE ALL ON FUNCTION public.current_user_has_role(public.role_name) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_has_role(public.role_name) FROM anon;
GRANT EXECUTE ON FUNCTION public.current_user_has_role(public.role_name) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_has_role(public.role_name) TO service_role;

COMMENT ON FUNCTION public.current_user_has_role(public.role_name) IS
    'Returns true only when the authenticated caller has the requested active TMJ role.';
