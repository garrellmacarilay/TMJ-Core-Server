-- TMJ-121: profile identity is user-editable, authorization state is not.
-- Role and status mutations are performed only by audited server workflows
-- using the service role after enforcing the account-management safeguards.

REVOKE ALL ON TABLE public.profiles FROM anon;
REVOKE ALL ON TABLE public.profiles FROM authenticated;

GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (
    first_name,
    middle_name,
    last_name,
    facebook_id,
    password_changed_at
) ON TABLE public.profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all_hr" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_all_hr" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;

CREATE POLICY "profiles_select_own"
ON public.profiles
FOR SELECT
TO authenticated
USING (id = (SELECT auth.uid()));

CREATE POLICY "profiles_select_authorized_staff"
ON public.profiles
FOR SELECT
TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
    OR public.current_user_has_role('Owner'::public.role_name)
);

CREATE POLICY "profiles_update_own_identity"
ON public.profiles
FOR UPDATE
TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY "profiles_update_staff_identity"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
)
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

REVOKE ALL ON TABLE public.roles FROM anon;
REVOKE ALL ON TABLE public.roles FROM authenticated;
GRANT SELECT ON TABLE public.roles TO authenticated;

DROP POLICY IF EXISTS "roles_insert_update_delete_owner" ON public.roles;
DROP POLICY IF EXISTS "roles_select_all" ON public.roles;

CREATE POLICY "roles_select_authenticated"
ON public.roles
FOR SELECT
TO authenticated
USING (true);
