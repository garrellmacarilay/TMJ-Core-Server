-- TMJ-121: one atomic, Applicant-only submission boundary. The function uses
-- authoritative requirement and file metadata rather than trusting filenames,
-- categories, sizes, or MIME types supplied by the browser.

CREATE UNIQUE INDEX IF NOT EXISTS uq_applicant_documents_file_asset
    ON public.applicant_documents (file_asset_id);

CREATE OR REPLACE FUNCTION public.submit_application(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id uuid := (SELECT auth.uid());
    v_applicant_id uuid;
    v_application_no text;
    v_profile jsonb := p_payload->'profile';
    v_personal jsonb := p_payload->'personal_information';
    v_legal jsonb := p_payload->'legal_information';
    v_document jsonb;
    v_education jsonb;
    v_employment jsonb;
    v_requirement record;
    v_file_asset record;
    v_missing_required integer;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Applicant authentication required';
    END IF;

    IF NOT public.current_user_has_role('Applicant'::public.role_name) THEN
        RAISE EXCEPTION 'Applicant role required';
    END IF;

    IF jsonb_typeof(v_profile) IS DISTINCT FROM 'object'
       OR jsonb_typeof(v_personal) IS DISTINCT FROM 'object'
       OR jsonb_typeof(v_legal) IS DISTINCT FROM 'object'
       OR jsonb_typeof(p_payload->'educational_background') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_payload->'employment_history') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_payload->'documents') IS DISTINCT FROM 'array'
       OR jsonb_array_length(p_payload->'educational_background') = 0
       OR jsonb_array_length(p_payload->'documents') = 0 THEN
        RAISE EXCEPTION 'Incomplete application payload';
    END IF;

    PERFORM 1
    FROM public.profiles
    WHERE id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profile not found for current user';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.applicants WHERE profile_id = v_user_id
    ) THEN
        RAISE EXCEPTION 'Application already submitted for this account';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_payload->'documents') AS document
        GROUP BY document->>'document_name'
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Only one upload is allowed for each requirement';
    END IF;

    SELECT count(*)::integer
    INTO v_missing_required
    FROM public.requirements AS requirement
    WHERE requirement.active
      AND requirement.required
      AND requirement.applies_to IN ('Applicant', 'Both')
      AND NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements(p_payload->'documents') AS document
          WHERE document->>'document_name' = requirement.name
            AND nullif(document->>'file_asset_id', '') IS NOT NULL
      );

    IF v_missing_required > 0 THEN
        RAISE EXCEPTION 'All required documents must be uploaded';
    END IF;

    UPDATE public.profiles
    SET first_name = btrim(v_profile->>'first_name'),
        middle_name = nullif(btrim(v_profile->>'middle_name'), ''),
        last_name = btrim(v_profile->>'last_name'),
        updated_at = now()
    WHERE id = v_user_id;

    IF nullif(btrim(v_profile->>'first_name'), '') IS NULL
       OR nullif(btrim(v_profile->>'last_name'), '') IS NULL THEN
        RAISE EXCEPTION 'Applicant name is required';
    END IF;

    v_application_no := 'APP-' || to_char(now(), 'YYYYMMDD') || '-' ||
        upper(substring(gen_random_uuid()::text FROM 1 FOR 6));

    INSERT INTO public.applicants (
        profile_id,
        application_no,
        status,
        date_applied
    )
    VALUES (
        v_user_id,
        v_application_no,
        'Pending'::public.application_status,
        current_date
    )
    RETURNING id INTO v_applicant_id;

    INSERT INTO public.personal_information (
        profile_id, birth_date, birth_place, gender, civil_status,
        citizenship, religion, blood_type, height, weight, address,
        contact_number, father_name, father_occupation, mother_name,
        mother_occupation, spouse_name, spouse_birthdate, spouse_birthplace,
        spouse_occupation, number_of_children, language,
        other_trainings_certifications, emergency_contact,
        emergency_contact_address, emergency_contact_number,
        emergency_contact_relationship
    )
    VALUES (
        v_user_id,
        nullif(v_personal->>'birth_date', '')::date,
        nullif(btrim(v_personal->>'birth_place'), ''),
        nullif(btrim(v_personal->>'gender'), ''),
        nullif(btrim(v_personal->>'civil_status'), ''),
        nullif(btrim(v_personal->>'citizenship'), ''),
        nullif(btrim(v_personal->>'religion'), ''),
        nullif(btrim(v_personal->>'blood_type'), ''),
        nullif(v_personal->>'height', '')::numeric,
        nullif(v_personal->>'weight', '')::numeric,
        nullif(btrim(v_personal->>'address'), ''),
        nullif(btrim(v_personal->>'contact_number'), ''),
        nullif(btrim(v_personal->>'father_name'), ''),
        nullif(btrim(v_personal->>'father_occupation'), ''),
        nullif(btrim(v_personal->>'mother_name'), ''),
        nullif(btrim(v_personal->>'mother_occupation'), ''),
        nullif(btrim(v_personal->>'spouse_name'), ''),
        nullif(v_personal->>'spouse_birthdate', '')::date,
        nullif(btrim(v_personal->>'spouse_birthplace'), ''),
        nullif(btrim(v_personal->>'spouse_occupation'), ''),
        coalesce(nullif(v_personal->>'number_of_children', '')::integer, 0),
        nullif(btrim(v_personal->>'language'), ''),
        nullif(btrim(v_personal->>'other_trainings_certifications'), ''),
        nullif(btrim(v_personal->>'emergency_contact'), ''),
        nullif(btrim(v_personal->>'emergency_contact_address'), ''),
        nullif(btrim(v_personal->>'emergency_contact_number'), ''),
        nullif(btrim(v_personal->>'emergency_contact_relationship'), '')
    );

    INSERT INTO public.applicant_legal_information (
        applicant_id, sss_number, pagibig_number, philhealth_number, tin_number
    )
    VALUES (
        v_applicant_id,
        nullif(btrim(v_legal->>'sss_number'), ''),
        nullif(btrim(v_legal->>'pagibig_number'), ''),
        nullif(btrim(v_legal->>'philhealth_number'), ''),
        nullif(btrim(v_legal->>'tin_number'), '')
    );

    FOR v_education IN
        SELECT value FROM jsonb_array_elements(
            p_payload->'educational_background'
        )
    LOOP
        INSERT INTO public.applicant_educational_background (
            applicant_id, level, school, course, from_year, to_year, graduated
        )
        VALUES (
            v_applicant_id,
            (v_education->>'level')::public.education_level,
            nullif(btrim(v_education->>'school'), ''),
            nullif(btrim(v_education->>'course'), ''),
            nullif(v_education->>'from_year', '')::integer,
            nullif(v_education->>'to_year', '')::integer,
            coalesce((v_education->>'graduated')::boolean, false)
        );
    END LOOP;

    FOR v_employment IN
        SELECT value FROM jsonb_array_elements(p_payload->'employment_history')
    LOOP
        INSERT INTO public.applicant_employment_history (
            applicant_id, company_name, start_date, end_date,
            reason_for_leaving
        )
        VALUES (
            v_applicant_id,
            btrim(v_employment->>'company_name'),
            nullif(v_employment->>'start_date', '')::date,
            nullif(v_employment->>'end_date', '')::date,
            nullif(btrim(v_employment->>'reason_for_leaving'), '')
        );
    END LOOP;

    FOR v_document IN
        SELECT value FROM jsonb_array_elements(p_payload->'documents')
    LOOP
        SELECT requirement.id, requirement.name, category.type
        INTO v_requirement
        FROM public.requirements AS requirement
        JOIN public.categories AS category ON category.id = requirement.category_id
        WHERE requirement.name = v_document->>'document_name'
          AND requirement.active
          AND requirement.applies_to IN ('Applicant', 'Both')
        LIMIT 1;

        IF v_requirement.id IS NULL THEN
            RAISE EXCEPTION 'Unknown document requirement: %',
                v_document->>'document_name';
        END IF;

        SELECT asset.id, asset.original_filename, asset.file_type, asset.file_size
        INTO v_file_asset
        FROM public.file_assets AS asset
        WHERE asset.id = nullif(v_document->>'file_asset_id', '')::uuid
          AND asset.uploaded_by = v_user_id
          AND asset.storage_provider = 'b2';

        IF v_file_asset.id IS NULL THEN
            RAISE EXCEPTION 'Uploaded file is missing or not owned by applicant';
        END IF;

        IF EXISTS (
            SELECT 1 FROM public.applicant_documents
            WHERE file_asset_id = v_file_asset.id
        ) THEN
            RAISE EXCEPTION 'Uploaded file has already been submitted';
        END IF;

        INSERT INTO public.applicant_documents (
            applicant_id, requirement_id, file_asset_id, category,
            document_name, original_filename, file_type, file_size
        )
        VALUES (
            v_applicant_id,
            v_requirement.id,
            v_file_asset.id,
            v_requirement.type,
            v_requirement.name,
            v_file_asset.original_filename,
            v_file_asset.file_type,
            v_file_asset.file_size
        );
    END LOOP;

    INSERT INTO public.applicant_stage_history (
        applicant_id, stage, started_at, remarks, created_by
    )
    VALUES (
        v_applicant_id,
        'Applied',
        now(),
        'Application submitted via Online Application Portal',
        v_user_id
    );

    INSERT INTO public.logs (profile_id, module, action, new_values)
    VALUES (
        v_user_id,
        'applicants',
        'Create',
        jsonb_build_object(
            'application_no', v_application_no,
            'applicant_id', v_applicant_id
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'applicant_id', v_applicant_id,
        'application_no', v_application_no,
        'status', 'Pending',
        'submitted_at', now()::text
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_application(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_application(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_application(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_application(jsonb) TO service_role;

COMMENT ON FUNCTION public.submit_application(jsonb) IS
    'Atomically persists one validated application for the authenticated Applicant.';
