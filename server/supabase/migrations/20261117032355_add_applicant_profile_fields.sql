-- TMJ-031: persist the additional personal-data fields approved for the
-- Applicant Online Application Portal.
ALTER TABLE public.personal_information
    ADD COLUMN IF NOT EXISTS blood_type VARCHAR(10),
    ADD COLUMN IF NOT EXISTS other_trainings_certifications TEXT;

COMMENT ON COLUMN public.personal_information.blood_type IS
    'Applicant-provided blood type from the Online Application Portal.';
COMMENT ON COLUMN public.personal_information.other_trainings_certifications IS
    'Applicant-provided summary of other relevant trainings or certifications.';

-- Keep application creation atomic while including the newly approved fields.
-- The authenticated caller is still resolved with auth.uid(), and every row is
-- written against that caller's own profile.
CREATE OR REPLACE FUNCTION public.submit_application(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id      UUID := auth.uid();
    v_profile_id   UUID;
    v_applicant_id UUID;
    v_app_no       TEXT;
    v_profile      JSONB;
    v_personal     JSONB;
    v_legal        JSONB;
    v_education    JSONB[];
    v_employment   JSONB[];
    v_documents    JSONB[];
    v_edu          JSONB;
    v_emp          JSONB;
    v_doc          JSONB;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT id INTO v_profile_id
    FROM public.profiles
    WHERE id = v_user_id;

    IF v_profile_id IS NULL THEN
        RAISE EXCEPTION 'Profile not found for current user';
    END IF;

    IF EXISTS (SELECT 1 FROM public.applicants WHERE profile_id = v_profile_id) THEN
        RAISE EXCEPTION 'Application already submitted for this account';
    END IF;

    v_profile    := p_payload->'profile';
    v_personal   := p_payload->'personal_information';
    v_legal      := p_payload->'legal_information';
    v_education  := ARRAY(SELECT jsonb_array_elements(p_payload->'educational_background'));
    v_employment := ARRAY(SELECT jsonb_array_elements(p_payload->'employment_history'));
    v_documents  := ARRAY(SELECT jsonb_array_elements(p_payload->'documents'));

    IF v_profile IS NULL
       OR v_personal IS NULL
       OR v_legal IS NULL
       OR v_education = ARRAY[]::JSONB[]
       OR v_documents = ARRAY[]::JSONB[] THEN
        RAISE EXCEPTION 'Incomplete application payload';
    END IF;

    v_app_no := 'APP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' ||
                UPPER(SUBSTRING(gen_random_uuid()::TEXT FROM 1 FOR 6));

    INSERT INTO public.applicants (profile_id, application_no, status, date_applied)
    VALUES (v_profile_id, v_app_no, 'Pending', CURRENT_DATE)
    RETURNING id INTO v_applicant_id;

    INSERT INTO public.personal_information (
        profile_id, birth_date, birth_place, gender, civil_status, citizenship,
        religion, blood_type, height, weight, address, contact_number,
        father_name, father_occupation, mother_name, mother_occupation,
        spouse_name, spouse_birthdate, spouse_birthplace, spouse_occupation,
        number_of_children, language, other_trainings_certifications,
        emergency_contact, emergency_contact_address, emergency_contact_number,
        emergency_contact_relationship
    ) VALUES (
        v_profile_id,
        NULLIF(v_personal->>'birth_date', ''),
        NULLIF(v_personal->>'birth_place', ''),
        NULLIF(v_personal->>'gender', ''),
        NULLIF(v_personal->>'civil_status', ''),
        NULLIF(v_personal->>'citizenship', ''),
        NULLIF(v_personal->>'religion', ''),
        NULLIF(v_personal->>'blood_type', ''),
        NULLIF((v_personal->>'height')::NUMERIC, 0),
        NULLIF((v_personal->>'weight')::NUMERIC, 0),
        NULLIF(v_personal->>'address', ''),
        NULLIF(v_personal->>'contact_number', ''),
        NULLIF(v_personal->>'father_name', ''),
        NULLIF(v_personal->>'father_occupation', ''),
        NULLIF(v_personal->>'mother_name', ''),
        NULLIF(v_personal->>'mother_occupation', ''),
        NULLIF(v_personal->>'spouse_name', ''),
        NULLIF(v_personal->>'spouse_birthdate', ''),
        NULLIF(v_personal->>'spouse_birthplace', ''),
        NULLIF(v_personal->>'spouse_occupation', ''),
        COALESCE((v_personal->>'number_of_children')::INTEGER, 0),
        NULLIF(v_personal->>'language', ''),
        NULLIF(v_personal->>'other_trainings_certifications', ''),
        NULLIF(v_personal->>'emergency_contact', ''),
        NULLIF(v_personal->>'emergency_contact_address', ''),
        NULLIF(v_personal->>'emergency_contact_number', ''),
        NULLIF(v_personal->>'emergency_contact_relationship', '')
    );

    INSERT INTO public.applicant_legal_information (
        applicant_id, sss_number, pagibig_number, philhealth_number, tin_number
    ) VALUES (
        v_applicant_id,
        NULLIF(v_legal->>'sss_number', ''),
        NULLIF(v_legal->>'pagibig_number', ''),
        NULLIF(v_legal->>'philhealth_number', ''),
        NULLIF(v_legal->>'tin_number', '')
    );

    FOREACH v_edu IN ARRAY v_education LOOP
        INSERT INTO public.applicant_educational_background (
            applicant_id, level, school, course, from_year, to_year, graduated
        ) VALUES (
            v_applicant_id,
            v_edu->>'level',
            NULLIF(v_edu->>'school', ''),
            NULLIF(v_edu->>'course', ''),
            NULLIF((v_edu->>'from_year')::INTEGER, 0),
            NULLIF((v_edu->>'to_year')::INTEGER, 0),
            COALESCE((v_edu->>'graduated')::BOOLEAN, FALSE)
        );
    END LOOP;

    FOREACH v_emp IN ARRAY v_employment LOOP
        INSERT INTO public.applicant_employment_history (
            applicant_id, company_name, start_date, end_date, reason_for_leaving
        ) VALUES (
            v_applicant_id,
            v_emp->>'company_name',
            NULLIF(v_emp->>'start_date', ''),
            NULLIF(v_emp->>'end_date', ''),
            NULLIF(v_emp->>'reason_for_leaving', '')
        );
    END LOOP;

    FOREACH v_doc IN ARRAY v_documents LOOP
        INSERT INTO public.applicant_documents (
            applicant_id, requirement_id, file_asset_id, category,
            document_name, original_filename, file_type, file_size
        ) VALUES (
            v_applicant_id,
            NULLIF(v_doc->>'requirement_id', '')::UUID,
            NULLIF(v_doc->>'file_asset_id', '')::UUID,
            v_doc->>'category',
            v_doc->>'document_name',
            v_doc->>'original_filename',
            NULLIF(v_doc->>'file_type', ''),
            NULLIF((v_doc->>'file_size')::BIGINT, 0)
        );
    END LOOP;

    INSERT INTO public.applicant_stage_history (
        applicant_id, stage, started_at, remarks
    ) VALUES (
        v_applicant_id, 'Applied', NOW(),
        'Application submitted via Online Application Portal'
    );

    INSERT INTO public.logs (profile_id, module, action, new_values)
    VALUES (
        v_profile_id, 'applicants', 'Create',
        jsonb_build_object('application_no', v_app_no, 'applicant_id', v_applicant_id)
    );

    RETURN jsonb_build_object(
        'success', true,
        'applicant_id', v_applicant_id,
        'application_no', v_app_no,
        'status', 'Pending',
        'submitted_at', NOW()::TEXT
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_application(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_application(JSONB) TO authenticated;
