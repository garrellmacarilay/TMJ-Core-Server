-- TMJ-121: authentication signup always creates an Applicant profile. Raw
-- user metadata can provide names but can never choose an authorization role.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    applicant_role_id uuid;
BEGIN
    SELECT id
    INTO applicant_role_id
    FROM public.roles
    WHERE name = 'Applicant'::public.role_name;

    IF applicant_role_id IS NULL THEN
        RAISE EXCEPTION 'Applicant role is not configured';
    END IF;

    INSERT INTO public.profiles (
        id,
        role_id,
        first_name,
        middle_name,
        last_name,
        facebook_id
    )
    VALUES (
        NEW.id,
        applicant_role_id,
        coalesce(nullif(btrim(NEW.raw_user_meta_data->>'first_name'), ''), 'Applicant'),
        nullif(btrim(NEW.raw_user_meta_data->>'middle_name'), ''),
        coalesce(nullif(btrim(NEW.raw_user_meta_data->>'last_name'), ''), 'User'),
        nullif(btrim(NEW.raw_user_meta_data->>'facebook_id'), '')
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

COMMENT ON FUNCTION public.handle_new_user() IS
    'Creates an Applicant profile for a new auth user without trusting role metadata.';
