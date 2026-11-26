-- TMJ-121: replace the Supabase Storage-coupled worker submission RPC with a
-- private-B2 file-asset boundary and retain prior versions.

DROP FUNCTION IF EXISTS public.submit_worker_requirement(uuid, text, text);

CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_requirement_submissions_file_asset
    ON public.employee_requirement_submissions (file_asset_id);

CREATE OR REPLACE FUNCTION public.submit_worker_requirement(
    p_employee_requirement_id uuid,
    p_file_asset_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id uuid := (SELECT auth.uid());
    v_requirement public.employee_requirements%rowtype;
    v_file_asset public.file_assets%rowtype;
    v_next_version integer;
    v_submission_id uuid;
BEGIN
    IF v_user_id IS NULL
       OR NOT public.current_user_has_role('Employee'::public.role_name) THEN
        RAISE EXCEPTION 'Worker authentication required';
    END IF;

    SELECT employee_requirement.*
    INTO v_requirement
    FROM public.employee_requirements AS employee_requirement
    JOIN public.employees AS employee
      ON employee.id = employee_requirement.employee_id
    WHERE employee_requirement.id = p_employee_requirement_id
      AND employee.profile_id = v_user_id
    FOR UPDATE OF employee_requirement;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Requirement not found';
    END IF;

    IF v_requirement.status NOT IN (
        'Pending'::public.requirement_status,
        'Rejected'::public.requirement_status,
        'Expired'::public.requirement_status
    ) THEN
        RAISE EXCEPTION 'This requirement cannot be submitted again';
    END IF;

    SELECT asset.*
    INTO v_file_asset
    FROM public.file_assets AS asset
    WHERE asset.id = p_file_asset_id
      AND asset.uploaded_by = v_user_id
      AND asset.storage_provider = 'b2';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Uploaded file is missing or not owned by worker';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.employee_requirement_submissions
        WHERE file_asset_id = p_file_asset_id
    ) THEN
        RAISE EXCEPTION 'Uploaded file has already been submitted';
    END IF;

    SELECT coalesce(max(version_number), 0) + 1
    INTO v_next_version
    FROM public.employee_requirement_submissions
    WHERE employee_requirement_id = p_employee_requirement_id;

    UPDATE public.employee_requirement_submissions
    SET is_current = false,
        updated_at = now()
    WHERE employee_requirement_id = p_employee_requirement_id
      AND is_current;

    INSERT INTO public.employee_requirement_submissions (
        employee_requirement_id,
        file_asset_id,
        version_number,
        is_current,
        status
    )
    VALUES (
        p_employee_requirement_id,
        p_file_asset_id,
        v_next_version,
        true,
        'Submitted'::public.requirement_status
    )
    RETURNING id INTO v_submission_id;

    UPDATE public.employee_requirements
    SET file_asset_id = p_file_asset_id,
        status = 'Submitted'::public.requirement_status,
        remarks = NULL,
        verified_by = NULL,
        verified_at = NULL,
        updated_at = now()
    WHERE id = p_employee_requirement_id;

    INSERT INTO public.logs (profile_id, module, action, new_values)
    VALUES (
        v_user_id,
        'worker_requirements',
        'Update',
        jsonb_build_object(
            'employee_requirement_id', p_employee_requirement_id,
            'submission_id', v_submission_id,
            'version_number', v_next_version
        )
    );

    RETURN jsonb_build_object(
        'submission_id', v_submission_id,
        'version_number', v_next_version,
        'status', 'Submitted'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_worker_requirement(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_worker_requirement(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_worker_requirement(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_worker_requirement(uuid, uuid) TO service_role;

COMMENT ON FUNCTION public.submit_worker_requirement(uuid, uuid) IS
    'Submits a worker-owned B2 file asset as a versioned requirement upload.';
