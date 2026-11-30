-- ============================================================================
-- TMJ MANPOWER SERVICES
-- Migration: applicant documents & application submission support
-- Purpose: US-1.1 — Applicant Records and Document Submission
--   Stores the documents uploaded through the Online Application Portal and
--   links them to the applicant's profile. Files themselves live in
--   Backblaze B2 (via file_assets); this table tracks the requirement
--   category each document satisfies so HR can review by category.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. FILE ASSETS — add Backblaze B2 storage columns
--    The base migration referenced Cloudinary; TMJ Core v1 stores files in
--    Backblaze B2. Add bucket/path columns so the client can locate the file.
-- ----------------------------------------------------------------------------
ALTER TABLE public.file_assets
    ADD COLUMN IF NOT EXISTS bucket VARCHAR(100),
    ADD COLUMN IF NOT EXISTS storage_path TEXT;

-- ----------------------------------------------------------------------------
-- 1b. STORAGE BUCKET — applicant documents
--    The Online Application Portal uploads applicant files here. The bucket
--    is private; access is mediated through the applicant_documents RLS
--    policies and signed URLs issued by the API.
-- ----------------------------------------------------------------------------
-- Hosted Supabase (Gar, 2026-11-30): the SQL-editor role does not own the
-- storage schema, so these statements can fail with 42501 "must be owner of
-- table objects" and roll back the whole migration. Each section below runs in
-- its own sub-block; a privilege error skips that section with a NOTICE.
-- Supabase enables RLS on storage.objects by default (deny-all without
-- policies), and TMJ-121 moved new uploads to private Backblaze B2, so a
-- skipped section never widens access to stored files.
DO $storage_bucket$
BEGIN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('applicant-documents', 'applicant-documents', FALSE)
    ON CONFLICT (id) DO NOTHING;
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE '00002: storage bucket not created (insufficient privilege); B2 is the active file store';
END;
$storage_bucket$;

-- ----------------------------------------------------------------------------
-- 1c. STORAGE POLICIES — applicant documents bucket
--    The base migration never configured storage.objects RLS. The bucket is
--    private; the applicant can only upload to and read from their own
--    applicant_id-prefixed prefix. All-or-nothing: on a privilege error none
--    of these policies are created.
-- ----------------------------------------------------------------------------
DO $storage_policies$
BEGIN
    BEGIN
        ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    EXCEPTION WHEN insufficient_privilege OR duplicate_object THEN
        NULL; -- already enabled by Supabase; only the owner may toggle it
    END;

    DROP POLICY IF EXISTS "objects_upload_own_prefix" ON storage.objects;
    CREATE POLICY "objects_upload_own_prefix" ON storage.objects
        FOR INSERT WITH CHECK (
            auth.uid() IS NOT NULL
            AND (storage.foldername(name))[1] = auth.uid()::TEXT
        );

    DROP POLICY IF EXISTS "objects_select_own_prefix" ON storage.objects;
    CREATE POLICY "objects_select_own_prefix" ON storage.objects
        FOR SELECT USING (
            auth.uid() IS NOT NULL
            AND (storage.foldername(name))[1] = auth.uid()::TEXT
        );

    DROP POLICY IF EXISTS "objects_update_own_prefix" ON storage.objects;
    CREATE POLICY "objects_update_own_prefix" ON storage.objects
        FOR UPDATE USING (
            auth.uid() IS NOT NULL
            AND (storage.foldername(name))[1] = auth.uid()::TEXT
        ) WITH CHECK (
            auth.uid() IS NOT NULL
            AND (storage.foldername(name))[1] = auth.uid()::TEXT
        );

    DROP POLICY IF EXISTS "objects_delete_own_prefix" ON storage.objects;
    CREATE POLICY "objects_delete_own_prefix" ON storage.objects
        FOR DELETE USING (
            auth.uid() IS NOT NULL
            AND (storage.foldername(name))[1] = auth.uid()::TEXT
        );

    DROP POLICY IF EXISTS "objects_all_hr" ON storage.objects;
    CREATE POLICY "objects_all_hr" ON storage.objects
        FOR ALL USING (
            public.current_user_has_role('HR Staff'::public.role_name)
            OR public.current_user_has_role('HR Manager'::public.role_name)
            OR public.current_user_has_role('Owner'::public.role_name)
        );
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE '00002: storage.objects policies not created (insufficient privilege); B2 is the active file store';
END;
$storage_policies$;

-- ----------------------------------------------------------------------------
-- 2. APPLICANT DOCUMENTS
--    One row per uploaded file per applicant. Categorized against the
--    requirements catalogue (Government / Clearance / Education / Identity).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.applicant_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id UUID NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
    requirement_id UUID REFERENCES public.requirements(id) ON DELETE SET NULL,
    file_asset_id UUID REFERENCES public.file_assets(id) ON DELETE SET NULL,
    category public.category_type NOT NULL,
    document_name VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(100),
    file_size BIGINT,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_app_doc_file_size CHECK (file_size IS NULL OR file_size >= 0)
);

-- ----------------------------------------------------------------------------
-- 2b. APPLICANTS — allow self-insert
--    The Online Application Portal lets an authenticated applicant create their
--    own applicant row. The base migration only granted select/update/all_hr.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "applicants_insert_own" ON public.applicants;
CREATE POLICY "applicants_insert_own" ON public.applicants
    FOR INSERT WITH CHECK (auth.uid() = profile_id);

-- ----------------------------------------------------------------------------
-- 2c. PERSONAL_INFORMATION — allow self-insert
--    Same gap: the base migration only granted select/update/all_hr.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "personal_info_insert_own" ON public.personal_information;
CREATE POLICY "personal_info_insert_own" ON public.personal_information
    FOR INSERT WITH CHECK (auth.uid() = profile_id);

-- ----------------------------------------------------------------------------
-- 2d. FILE ASSETS — allow uploader to insert their own
--    The base migration only granted select/update to the uploader; without an
--    insert policy the applicant cannot register a B2 upload row before
--    linking it to applicant_documents.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "file_assets_insert_own" ON public.file_assets;
CREATE POLICY "file_assets_insert_own" ON public.file_assets
    FOR INSERT WITH CHECK (auth.uid() = uploaded_by);

-- ----------------------------------------------------------------------------
-- 3. APPLICANT STAGE HISTORY — RLS
--    The applicant records their own stage progression (Applied -> Review ->
--    Approved/Rejected); HR can view all.
-- ----------------------------------------------------------------------------
ALTER TABLE public.applicant_stage_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "applicant_stage_history_select_own" ON public.applicant_stage_history;
CREATE POLICY "applicant_stage_history_select_own" ON public.applicant_stage_history
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.applicants a
            WHERE a.id = applicant_stage_history.applicant_id
              AND a.profile_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "applicant_stage_history_insert_own" ON public.applicant_stage_history;
CREATE POLICY "applicant_stage_history_insert_own" ON public.applicant_stage_history
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.applicants a
            WHERE a.id = applicant_stage_history.applicant_id
              AND a.profile_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "applicant_stage_history_all_hr" ON public.applicant_stage_history;
CREATE POLICY "applicant_stage_history_all_hr" ON public.applicant_stage_history
    FOR ALL USING (
        public.current_user_has_role('HR Staff'::public.role_name)
        OR public.current_user_has_role('HR Manager'::public.role_name)
        OR public.current_user_has_role('Owner'::public.role_name)
    );

-- ----------------------------------------------------------------------------
-- 4. APPLICANT LEGAL INFORMATION — SSS / PhilHealth / Pag-IBIG / TIN
--    Applicant-scoped (not employee-scoped) because these are captured during
--    intake and later promoted to government_identifiers when hired.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.applicant_legal_information (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id UUID NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
    sss_number VARCHAR(100),
    pagibig_number VARCHAR(100),
    philhealth_number VARCHAR(100),
    tin_number VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    CONSTRAINT uq_applicant_legal_information_applicant UNIQUE (applicant_id)
);

-- ----------------------------------------------------------------------------
-- 5. APPLICANT EDUCATIONAL BACKGROUND
--    Mirrors educational_background but keyed to the applicant so intake data
--    is preserved before the applicant becomes an employee.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.applicant_educational_background (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id UUID NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
    level public.education_level NOT NULL,
    school VARCHAR(255),
    course VARCHAR(255),
    from_year INTEGER,
    to_year INTEGER,
    graduated BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    CONSTRAINT chk_app_education_years CHECK (from_year IS NULL OR to_year IS NULL OR to_year >= from_year)
);

-- ----------------------------------------------------------------------------
-- 6. APPLICANT EMPLOYMENT HISTORY
--    Mirrors employment_history but keyed to the applicant.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.applicant_employment_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id UUID NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
    company_name VARCHAR(255) NOT NULL,
    start_date DATE,
    end_date DATE,
    reason_for_leaving TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    CONSTRAINT chk_app_employment_dates CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date)
);

-- ----------------------------------------------------------------------------
-- 7. INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_applicant_documents_applicant_id
    ON public.applicant_documents(applicant_id);
CREATE INDEX IF NOT EXISTS idx_applicant_documents_requirement_id
    ON public.applicant_documents(requirement_id);
CREATE INDEX IF NOT EXISTS idx_applicant_documents_category
    ON public.applicant_documents(category);

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

-- Applicant can view / manage their own uploaded documents.
DROP POLICY IF EXISTS "applicant_documents_select_own" ON public.applicant_documents;
CREATE POLICY "applicant_documents_select_own" ON public.applicant_documents
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.applicants a
            WHERE a.id = applicant_documents.applicant_id
              AND a.profile_id = auth.uid()
        )
    );

-- Applicant can insert their own documents.
DROP POLICY IF EXISTS "applicant_documents_insert_own" ON public.applicant_documents;
CREATE POLICY "applicant_documents_insert_own" ON public.applicant_documents
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.applicants a
            WHERE a.id = applicant_documents.applicant_id
              AND a.profile_id = auth.uid()
        )
    );

-- Applicant can update (replace) their own documents.
DROP POLICY IF EXISTS "applicant_documents_update_own" ON public.applicant_documents;
CREATE POLICY "applicant_documents_update_own" ON public.applicant_documents
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.applicants a
            WHERE a.id = applicant_documents.applicant_id
              AND a.profile_id = auth.uid()
        )
    ) WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.applicants a
            WHERE a.id = applicant_documents.applicant_id
              AND a.profile_id = auth.uid()
        )
    );

-- HR / Manager / Owner full access.
DROP POLICY IF EXISTS "applicant_documents_all_hr" ON public.applicant_documents;
CREATE POLICY "applicant_documents_all_hr" ON public.applicant_documents
    FOR ALL USING (
        public.current_user_has_role('HR Staff'::public.role_name)
        OR public.current_user_has_role('HR Manager'::public.role_name)
        OR public.current_user_has_role('Owner'::public.role_name)
    );

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY — applicant intake tables
--    Applicant owns their intake data; HR/Manager/Owner can read all.
-- ----------------------------------------------------------------------------
ALTER TABLE public.applicant_legal_information ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_educational_background ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_employment_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "applicant_legal_info_select_own" ON public.applicant_legal_information;
CREATE POLICY "applicant_legal_info_select_own" ON public.applicant_legal_information
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_legal_info_insert_own" ON public.applicant_legal_information;
CREATE POLICY "applicant_legal_info_insert_own" ON public.applicant_legal_information
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_legal_info_update_own" ON public.applicant_legal_information;
CREATE POLICY "applicant_legal_info_update_own" ON public.applicant_legal_information
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    ) WITH CHECK (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_legal_info_all_hr" ON public.applicant_legal_information;
CREATE POLICY "applicant_legal_info_all_hr" ON public.applicant_legal_information
    FOR ALL USING (
        public.current_user_has_role('HR Staff'::public.role_name)
        OR public.current_user_has_role('HR Manager'::public.role_name)
        OR public.current_user_has_role('Owner'::public.role_name)
    );

DROP POLICY IF EXISTS "applicant_education_select_own" ON public.applicant_educational_background;
CREATE POLICY "applicant_education_select_own" ON public.applicant_educational_background
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_education_insert_own" ON public.applicant_educational_background;
CREATE POLICY "applicant_education_insert_own" ON public.applicant_educational_background
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_education_update_own" ON public.applicant_educational_background;
CREATE POLICY "applicant_education_update_own" ON public.applicant_educational_background
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    ) WITH CHECK (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_education_all_hr" ON public.applicant_educational_background;
CREATE POLICY "applicant_education_all_hr" ON public.applicant_educational_background
    FOR ALL USING (
        public.current_user_has_role('HR Staff'::public.role_name)
        OR public.current_user_has_role('HR Manager'::public.role_name)
        OR public.current_user_has_role('Owner'::public.role_name)
    );

DROP POLICY IF EXISTS "applicant_employment_select_own" ON public.applicant_employment_history;
CREATE POLICY "applicant_employment_select_own" ON public.applicant_employment_history
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_employment_insert_own" ON public.applicant_employment_history;
CREATE POLICY "applicant_employment_insert_own" ON public.applicant_employment_history
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_employment_update_own" ON public.applicant_employment_history;
CREATE POLICY "applicant_employment_update_own" ON public.applicant_employment_history
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    ) WITH CHECK (
        EXISTS (SELECT 1 FROM public.applicants a WHERE a.id = applicant_id AND a.profile_id = auth.uid())
    );

DROP POLICY IF EXISTS "applicant_employment_all_hr" ON public.applicant_employment_history;
CREATE POLICY "applicant_employment_all_hr" ON public.applicant_employment_history
    FOR ALL USING (
        public.current_user_has_role('HR Staff'::public.role_name)
        OR public.current_user_has_role('HR Manager'::public.role_name)
        OR public.current_user_has_role('Owner'::public.role_name)
    );

-- ----------------------------------------------------------------------------
-- 7. TRIGGER: updated_at
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_applicant_documents_updated_at ON public.applicant_documents;
CREATE TRIGGER trg_applicant_documents_updated_at
    BEFORE UPDATE ON public.applicant_documents
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applicant_legal_info_updated_at ON public.applicant_legal_information;
CREATE TRIGGER trg_applicant_legal_info_updated_at
    BEFORE UPDATE ON public.applicant_legal_information
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applicant_education_updated_at ON public.applicant_educational_background;
CREATE TRIGGER trg_applicant_education_updated_at
    BEFORE UPDATE ON public.applicant_educational_background
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applicant_employment_updated_at ON public.applicant_employment_history;
CREATE TRIGGER trg_applicant_employment_updated_at
    BEFORE UPDATE ON public.applicant_employment_history
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. INDEXES for the new intake tables
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_applicant_legal_info_applicant_id
    ON public.applicant_legal_information(applicant_id);
CREATE INDEX IF NOT EXISTS idx_applicant_education_applicant_id
    ON public.applicant_educational_background(applicant_id);
CREATE INDEX IF NOT EXISTS idx_applicant_employment_applicant_id
    ON public.applicant_employment_history(applicant_id);

-- ----------------------------------------------------------------------------
-- 9. SUBMIT_APPLICATION — atomic intake transaction
--    Called by the Online Application Portal via `supabase.rpc`. Runs inside a
--    single transaction so the applicant either has a complete application or
--    nothing is persisted. SECURITY DEFINER so the function can write to all
--    the intake tables on the applicant's behalf; the caller is still required
--    to be authenticated (auth.uid() is checked first).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_application(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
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
    v_req          JSONB;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT id INTO v_profile_id FROM public.profiles WHERE id = v_user_id;
    IF v_profile_id IS NULL THEN
        RAISE EXCEPTION 'Profile not found for current user';
    END IF;

    -- One application per profile; prevent silent duplicates.
    IF EXISTS (SELECT 1 FROM public.applicants WHERE profile_id = v_profile_id) THEN
        RAISE EXCEPTION 'Application already submitted for this account';
    END IF;

    v_profile   := p_payload->'profile';
    v_personal  := p_payload->'personal_information';
    v_legal     := p_payload->'legal_information';
    v_education := ARRAY(SELECT jsonb_array_elements(p_payload->'educational_background'));
    v_employment := ARRAY(SELECT jsonb_array_elements(p_payload->'employment_history'));
    v_documents := ARRAY(SELECT jsonb_array_elements(p_payload->'documents'));

    IF v_profile IS NULL
       OR v_personal IS NULL
       OR v_legal IS NULL
       OR v_education = ARRAY[]::JSONB[]
       OR v_documents = ARRAY[]::JSONB[] THEN
        RAISE EXCEPTION 'Incomplete application payload';
    END IF;

    -- Application number: APP-YYYYMMDD-XXXXXX
    v_app_no := 'APP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' ||
                UPPER(SUBSTRING(gen_random_uuid()::TEXT FROM 1 FOR 6));

    BEGIN
        INSERT INTO public.applicants (profile_id, application_no, status, date_applied)
        VALUES (v_profile_id, v_app_no, 'Pending', CURRENT_DATE)
        RETURNING id INTO v_applicant_id;

        INSERT INTO public.personal_information (
            profile_id, birth_date, birth_place, gender, civil_status, citizenship,
            religion, height, weight, address, contact_number, father_name,
            father_occupation, mother_name, mother_occupation, spouse_name,
            spouse_birthdate, spouse_birthplace, spouse_occupation,
            number_of_children, language, emergency_contact,
            emergency_contact_address, emergency_contact_number,
            emergency_contact_relationship
        ) VALUES (
            v_profile_id,
            NULLIF(v_personal->>'birth_date', ''),
            NULLIF(v_personal->>'birth_place', ''),
            NULLIF(v_personal->>'gender', ''),
            NULLIF(v_personal->>'civil_status', ''),
            NULLIF(v_personal->>'citizenship', ''),
            NULLIF(v_personal->>'religion', ''),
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
    EXCEPTION WHEN OTHERS THEN
        RAISE;
    END;
END;
$$;