-- TMJ-121: merge the duplicate demo worker into the dependency-rich canonical
-- record, then enforce one employee per authenticated profile. Production
-- execution remains behind the separate rollout approval gate.

ALTER TABLE public.employees
    ADD COLUMN IF NOT EXISTS archived_at timestamptz,
    ADD COLUMN IF NOT EXISTS archived_by uuid
        REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS archive_reason text;

DO $$
DECLARE
    canonical_employee_id uuid;
    duplicate_employee_id uuid;
    canonical_profile_id uuid;
    duplicate_profile_id uuid;
BEGIN
    SELECT id, profile_id
    INTO canonical_employee_id, canonical_profile_id
    FROM public.employees
    WHERE employee_no = 'TMJ-DEMO-WORKER';

    SELECT id, profile_id
    INTO duplicate_employee_id, duplicate_profile_id
    FROM public.employees
    WHERE employee_no = 'DEMO-EMP-001';

    IF canonical_employee_id IS NULL OR duplicate_employee_id IS NULL THEN
        RETURN;
    END IF;

    IF canonical_profile_id IS DISTINCT FROM duplicate_profile_id THEN
        RAISE EXCEPTION 'Demo employee rows do not belong to the same profile';
    END IF;

    UPDATE public.deployment
    SET employee_id = canonical_employee_id,
        updated_at = now()
    WHERE employee_id = duplicate_employee_id;

    UPDATE public.employee_requirements
    SET employee_id = canonical_employee_id,
        updated_at = now()
    WHERE employee_id = duplicate_employee_id;

    UPDATE public.government_identifiers
    SET employee_id = canonical_employee_id,
        updated_at = now()
    WHERE employee_id = duplicate_employee_id;

    UPDATE public.educational_background
    SET employee_id = canonical_employee_id,
        updated_at = now()
    WHERE employee_id = duplicate_employee_id;

    UPDATE public.employment_history
    SET employee_id = canonical_employee_id,
        updated_at = now()
    WHERE employee_id = duplicate_employee_id;

    UPDATE public.generated_documents
    SET employee_id = canonical_employee_id,
        updated_at = now()
    WHERE employee_id = duplicate_employee_id;

    DELETE FROM public.employees WHERE id = duplicate_employee_id;
END;
$$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.employees
        GROUP BY profile_id
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot enforce employee profile uniqueness while duplicates remain';
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_profile_id
    ON public.employees (profile_id);

CREATE TABLE IF NOT EXISTS public.deployment_contract_extensions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    deployment_id uuid NOT NULL
        REFERENCES public.deployment(id) ON DELETE RESTRICT,
    previous_contract_end date NOT NULL,
    new_contract_end date NOT NULL,
    reason text NOT NULL,
    extended_by uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    extended_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_contract_extension_dates
        CHECK (new_contract_end > previous_contract_end),
    CONSTRAINT chk_contract_extension_reason
        CHECK (nullif(btrim(reason), '') IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_deployment_contract_extensions_deployment
    ON public.deployment_contract_extensions (deployment_id, extended_at DESC);

ALTER TABLE public.deployment_contract_extensions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.deployment_contract_extensions FROM anon;
REVOKE ALL ON public.deployment_contract_extensions FROM authenticated;
GRANT SELECT, INSERT ON public.deployment_contract_extensions TO authenticated;

CREATE POLICY "contract_extensions_select_own"
ON public.deployment_contract_extensions
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.deployment AS deployment_row
        JOIN public.employees AS employee
          ON employee.id = deployment_row.employee_id
        WHERE deployment_row.id = deployment_contract_extensions.deployment_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "contract_extensions_select_hr"
ON public.deployment_contract_extensions
FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
    OR public.current_user_has_role('Owner'::public.role_name)
);

CREATE POLICY "contract_extensions_insert_operational_hr"
ON public.deployment_contract_extensions
FOR INSERT TO authenticated
WITH CHECK (
    extended_by = (SELECT auth.uid())
    AND (
        public.current_user_has_role('HR Staff'::public.role_name)
        OR public.current_user_has_role('HR Manager'::public.role_name)
    )
);
