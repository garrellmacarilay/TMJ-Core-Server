-- DRAFT (governed: authentication / signup profile creation). NOT APPLIED.
-- Awaiting Gar's approval. See 2026-12-29-facebook-signup-names.md.
--
-- Facebook signups carry full_name / name, not first_name / last_name, so
-- handle_new_user() named them "Applicant User". This adds a name fallback to
-- the TMJ-121 definition (20261126103526). Everything else is unchanged.
-- Existing profiles are not backfilled.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    applicant_role_id uuid;
    v_first_name text := nullif(btrim(NEW.raw_user_meta_data->>'first_name'), '');
    v_last_name  text := nullif(btrim(NEW.raw_user_meta_data->>'last_name'), '');
    v_full_name  text;
BEGIN
    SELECT id
    INTO applicant_role_id
    FROM public.roles
    WHERE name = 'Applicant'::public.role_name;

    IF applicant_role_id IS NULL THEN
        RAISE EXCEPTION 'Applicant role is not configured';
    END IF;

    -- OAuth signup (Facebook): only a full name is supplied. Splitting on the
    -- last space is a heuristic: "Juan dela Cruz" becomes "Juan dela" / "Cruz".
    -- The applicant cannot correct this in the application form (Full Name is
    -- read-only there); HR Staff can correct it during application review.
    -- Truncated to the varchar(100) columns so a long name cannot fail signup.
    IF v_first_name IS NULL AND v_last_name IS NULL THEN
        v_full_name := coalesce(
            nullif(btrim(regexp_replace(NEW.raw_user_meta_data->>'full_name', '\s+', ' ', 'g')), ''),
            nullif(btrim(regexp_replace(NEW.raw_user_meta_data->>'name', '\s+', ' ', 'g')), '')
        );

        IF strpos(v_full_name, ' ') > 0 THEN
            v_last_name  := split_part(v_full_name, ' ', -1);
            v_first_name := left(left(v_full_name, -(length(v_last_name) + 1)), 100);
            v_last_name  := left(v_last_name, 100);
        ELSE
            v_first_name := left(v_full_name, 100);
        END IF;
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
        coalesce(v_first_name, 'Applicant'),
        nullif(btrim(NEW.raw_user_meta_data->>'middle_name'), ''),
        coalesce(v_last_name, 'User'),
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
