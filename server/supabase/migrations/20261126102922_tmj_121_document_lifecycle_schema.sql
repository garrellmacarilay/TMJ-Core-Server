-- TMJ-121: complete applicant intake and retain every applicant/worker upload
-- as an auditable version. File bytes live in private Backblaze B2 buckets;
-- these tables store authorization and lifecycle metadata only.

DO $$
BEGIN
    CREATE TYPE public.document_review_status AS ENUM (
        'Submitted', 'Verified', 'Rejected', 'Superseded'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END;
$$;

ALTER TABLE public.personal_information
    ADD COLUMN IF NOT EXISTS blood_type varchar(10),
    ADD COLUMN IF NOT EXISTS other_trainings_certifications text;

ALTER TABLE public.file_assets
    ADD COLUMN IF NOT EXISTS bucket varchar(100),
    ADD COLUMN IF NOT EXISTS storage_path text,
    ADD COLUMN IF NOT EXISTS storage_provider varchar(30),
    ADD COLUMN IF NOT EXISTS checksum_sha256 varchar(64);

UPDATE public.file_assets
SET storage_provider = CASE
    WHEN cloudinary_public_id IS NOT NULL THEN 'cloudinary'
    WHEN bucket IS NOT NULL THEN 'supabase'
    ELSE 'unknown'
END
WHERE storage_provider IS NULL;

ALTER TABLE public.file_assets
    ALTER COLUMN storage_provider SET DEFAULT 'b2';

ALTER TABLE public.file_assets
    DROP CONSTRAINT IF EXISTS chk_file_assets_storage_provider;

ALTER TABLE public.file_assets
    ADD CONSTRAINT chk_file_assets_storage_provider
    CHECK (storage_provider IN ('b2', 'supabase', 'cloudinary', 'unknown'));

ALTER TABLE public.requirements
    ADD COLUMN IF NOT EXISTS required boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS applies_to varchar(20) NOT NULL DEFAULT 'Employee';

ALTER TABLE public.requirements
    DROP CONSTRAINT IF EXISTS chk_requirements_applies_to;

ALTER TABLE public.requirements
    ADD CONSTRAINT chk_requirements_applies_to
    CHECK (applies_to IN ('Applicant', 'Employee', 'Both'));

CREATE TABLE IF NOT EXISTS public.applicant_legal_information (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id uuid NOT NULL UNIQUE
        REFERENCES public.applicants(id) ON DELETE RESTRICT,
    sss_number varchar(100),
    pagibig_number varchar(100),
    philhealth_number varchar(100),
    tin_number varchar(100),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.applicant_educational_background (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id uuid NOT NULL
        REFERENCES public.applicants(id) ON DELETE RESTRICT,
    level public.education_level NOT NULL,
    school varchar(255),
    course varchar(255),
    from_year integer,
    to_year integer,
    graduated boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz,
    CONSTRAINT chk_applicant_education_years
        CHECK (from_year IS NULL OR to_year IS NULL OR to_year >= from_year)
);

CREATE TABLE IF NOT EXISTS public.applicant_employment_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id uuid NOT NULL
        REFERENCES public.applicants(id) ON DELETE RESTRICT,
    company_name varchar(255) NOT NULL,
    start_date date,
    end_date date,
    reason_for_leaving text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz,
    CONSTRAINT chk_applicant_employment_dates
        CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.applicant_documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id uuid NOT NULL
        REFERENCES public.applicants(id) ON DELETE RESTRICT,
    requirement_id uuid NOT NULL
        REFERENCES public.requirements(id) ON DELETE RESTRICT,
    file_asset_id uuid NOT NULL
        REFERENCES public.file_assets(id) ON DELETE RESTRICT,
    category public.category_type NOT NULL,
    document_name varchar(255) NOT NULL,
    original_filename varchar(255) NOT NULL,
    file_type varchar(100),
    file_size bigint,
    version_number integer NOT NULL DEFAULT 1,
    is_current boolean NOT NULL DEFAULT true,
    review_status public.document_review_status NOT NULL DEFAULT 'Submitted',
    rejection_reason text,
    reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at timestamptz,
    supersedes_document_id uuid
        REFERENCES public.applicant_documents(id) ON DELETE RESTRICT,
    uploaded_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz,
    CONSTRAINT chk_applicant_document_file_size
        CHECK (file_size IS NULL OR file_size >= 0),
    CONSTRAINT chk_applicant_document_version CHECK (version_number > 0),
    CONSTRAINT chk_applicant_document_rejection
        CHECK (
            review_status <> 'Rejected'
            OR nullif(btrim(rejection_reason), '') IS NOT NULL
        )
);

CREATE TABLE IF NOT EXISTS public.employee_requirement_submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_requirement_id uuid NOT NULL
        REFERENCES public.employee_requirements(id) ON DELETE RESTRICT,
    file_asset_id uuid NOT NULL
        REFERENCES public.file_assets(id) ON DELETE RESTRICT,
    version_number integer NOT NULL DEFAULT 1,
    is_current boolean NOT NULL DEFAULT true,
    status public.requirement_status NOT NULL DEFAULT 'Submitted',
    rejection_reason text,
    reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at timestamptz,
    supersedes_submission_id uuid
        REFERENCES public.employee_requirement_submissions(id) ON DELETE RESTRICT,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz,
    CONSTRAINT chk_employee_requirement_submission_version
        CHECK (version_number > 0),
    CONSTRAINT chk_employee_requirement_submission_rejection
        CHECK (
            status <> 'Rejected'
            OR nullif(btrim(rejection_reason), '') IS NOT NULL
        )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_applicant_documents_current_requirement
    ON public.applicant_documents (applicant_id, requirement_id)
    WHERE is_current;

CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_requirement_submissions_current
    ON public.employee_requirement_submissions (employee_requirement_id)
    WHERE is_current;

CREATE INDEX IF NOT EXISTS idx_applicant_documents_applicant
    ON public.applicant_documents (applicant_id, uploaded_at DESC);

CREATE INDEX IF NOT EXISTS idx_employee_requirement_submissions_requirement
    ON public.employee_requirement_submissions (
        employee_requirement_id,
        submitted_at DESC
    );

CREATE INDEX IF NOT EXISTS idx_applicant_education_applicant
    ON public.applicant_educational_background (applicant_id);

CREATE INDEX IF NOT EXISTS idx_applicant_employment_applicant
    ON public.applicant_employment_history (applicant_id);

ALTER TABLE public.applicant_legal_information ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_educational_background ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_employment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_requirement_submissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.applicant_legal_information,
    public.applicant_educational_background,
    public.applicant_employment_history,
    public.applicant_documents,
    public.employee_requirement_submissions FROM anon;

REVOKE ALL ON public.applicant_legal_information,
    public.applicant_educational_background,
    public.applicant_employment_history,
    public.applicant_documents,
    public.employee_requirement_submissions FROM authenticated;

GRANT SELECT, UPDATE ON public.applicant_legal_information,
    public.applicant_educational_background,
    public.applicant_employment_history,
    public.applicant_documents TO authenticated;

GRANT SELECT, UPDATE ON public.employee_requirement_submissions TO authenticated;

CREATE POLICY "applicant_legal_information_select_own"
ON public.applicant_legal_information FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.applicants AS applicant
        WHERE applicant.id = applicant_legal_information.applicant_id
          AND applicant.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "applicant_legal_information_select_staff"
ON public.applicant_legal_information FOR SELECT TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_legal_information_update_staff"
ON public.applicant_legal_information FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_education_select_own"
ON public.applicant_educational_background FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.applicants AS applicant
        WHERE applicant.id = applicant_educational_background.applicant_id
          AND applicant.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "applicant_education_select_staff"
ON public.applicant_educational_background FOR SELECT TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_education_update_staff"
ON public.applicant_educational_background FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_employment_select_own"
ON public.applicant_employment_history FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.applicants AS applicant
        WHERE applicant.id = applicant_employment_history.applicant_id
          AND applicant.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "applicant_employment_select_staff"
ON public.applicant_employment_history FOR SELECT TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_employment_update_staff"
ON public.applicant_employment_history FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_documents_select_own"
ON public.applicant_documents FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.applicants AS applicant
        WHERE applicant.id = applicant_documents.applicant_id
          AND applicant.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "applicant_documents_select_staff"
ON public.applicant_documents FOR SELECT TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_documents_update_staff"
ON public.applicant_documents FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "employee_requirement_submissions_select_own"
ON public.employee_requirement_submissions FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.employee_requirements AS employee_requirement
        JOIN public.employees AS employee
          ON employee.id = employee_requirement.employee_id
        WHERE employee_requirement.id = employee_requirement_submissions.employee_requirement_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "employee_requirement_submissions_select_operational_hr"
ON public.employee_requirement_submissions FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "employee_requirement_submissions_update_operational_hr"
ON public.employee_requirement_submissions FOR UPDATE TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
)
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

DROP TRIGGER IF EXISTS trg_applicant_legal_information_updated_at
ON public.applicant_legal_information;
CREATE TRIGGER trg_applicant_legal_information_updated_at
BEFORE UPDATE ON public.applicant_legal_information
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applicant_education_updated_at
ON public.applicant_educational_background;
CREATE TRIGGER trg_applicant_education_updated_at
BEFORE UPDATE ON public.applicant_educational_background
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applicant_employment_updated_at
ON public.applicant_employment_history;
CREATE TRIGGER trg_applicant_employment_updated_at
BEFORE UPDATE ON public.applicant_employment_history
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applicant_documents_updated_at
ON public.applicant_documents;
CREATE TRIGGER trg_applicant_documents_updated_at
BEFORE UPDATE ON public.applicant_documents
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_employee_requirement_submissions_updated_at
ON public.employee_requirement_submissions;
CREATE TRIGGER trg_employee_requirement_submissions_updated_at
BEFORE UPDATE ON public.employee_requirement_submissions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.categories (type, name, required)
VALUES
    ('Identity'::public.category_type, 'Personal Information', true),
    ('Education'::public.category_type, 'Educational Requirements', true),
    ('Government'::public.category_type, 'Government Requirements', true),
    ('Clearance'::public.category_type, 'Legal Requirements', true)
ON CONFLICT (type, name)
DO UPDATE SET required = true, updated_at = now();

WITH requirement_seed(category_type, category_name, requirement_name, required) AS (
    VALUES
        ('Identity'::public.category_type, 'Personal Information', 'Resume', true),
        ('Identity'::public.category_type, 'Personal Information', '2x2 ID Picture', true),
        ('Identity'::public.category_type, 'Personal Information', 'Valid Government IDs', true),
        ('Identity'::public.category_type, 'Personal Information', 'Birth Certificate (PSA)', true),
        ('Identity'::public.category_type, 'Personal Information', 'Marriage Certificate (if applicable)', false),
        ('Education'::public.category_type, 'Educational Requirements', 'Diploma', true),
        ('Education'::public.category_type, 'Educational Requirements', 'Transcript of Records', false),
        ('Education'::public.category_type, 'Educational Requirements', 'TESDA Certificate (if applicable)', false),
        ('Government'::public.category_type, 'Government Requirements', 'SSS E-1 Form', true),
        ('Government'::public.category_type, 'Government Requirements', 'PhilHealth MDR', true),
        ('Government'::public.category_type, 'Government Requirements', 'Pag-IBIG MDF', true),
        ('Government'::public.category_type, 'Government Requirements', 'TIN ID (if available)', false),
        ('Government'::public.category_type, 'Government Requirements', 'Cedula', true),
        ('Clearance'::public.category_type, 'Legal Requirements', 'NBI Clearance', true),
        ('Clearance'::public.category_type, 'Legal Requirements', 'Police Clearance', true),
        ('Clearance'::public.category_type, 'Legal Requirements', 'Barangay Clearance', true),
        ('Clearance'::public.category_type, 'Legal Requirements', 'Medical Certificate', true),
        ('Clearance'::public.category_type, 'Legal Requirements', 'Drug Test Result', true)
)
INSERT INTO public.requirements (category_id, name, required, applies_to, active)
SELECT category.id, seed.requirement_name, seed.required, 'Applicant', true
FROM requirement_seed AS seed
JOIN public.categories AS category
  ON category.type = seed.category_type
 AND category.name = seed.category_name
ON CONFLICT (category_id, name)
DO UPDATE SET
    required = EXCLUDED.required,
    applies_to = CASE
        WHEN public.requirements.applies_to = 'Employee' THEN 'Both'
        ELSE public.requirements.applies_to
    END,
    active = true,
    updated_at = now();
