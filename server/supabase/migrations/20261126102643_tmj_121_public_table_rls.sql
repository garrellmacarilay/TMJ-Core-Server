-- TMJ-121: replace permissive public policies and default Data API grants with
-- the approved role matrix. Service-role server workflows continue to bypass
-- RLS, but every browser/caller-token path is least privilege.

DO $$
DECLARE
    policy_row record;
BEGIN
    FOR policy_row IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = ANY (ARRAY[
              'applicant_stage_history', 'applicants', 'categories',
              'client_companies', 'deployment', 'educational_background',
              'employee_requirements', 'employees', 'employment_history',
              'file_assets', 'generated_documents', 'government_identifiers',
              'logs', 'notifications', 'personal_information', 'positions',
              'requirements', 'test_connection'
          ])
    LOOP
        EXECUTE format(
            'DROP POLICY IF EXISTS %I ON %I.%I',
            policy_row.policyname,
            policy_row.schemaname,
            policy_row.tablename
        );
    END LOOP;
END;
$$;

DO $$
DECLARE
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'applicant_stage_history', 'applicants', 'categories',
        'client_companies', 'deployment', 'educational_background',
        'employee_requirements', 'employees', 'employment_history',
        'file_assets', 'generated_documents', 'government_identifiers',
        'logs', 'notifications', 'personal_information', 'positions',
        'requirements', 'test_connection'
    ]
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', table_name);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', table_name);
    END LOOP;
END;
$$;

-- Reference catalogues.
GRANT SELECT ON public.categories, public.requirements TO authenticated;

CREATE POLICY "categories_select_authenticated"
ON public.categories FOR SELECT TO authenticated USING (true);

CREATE POLICY "requirements_select_authenticated"
ON public.requirements FOR SELECT TO authenticated USING (true);

GRANT SELECT, INSERT, UPDATE ON public.client_companies, public.positions TO authenticated;

CREATE POLICY "client_companies_select_hr"
ON public.client_companies FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
    OR public.current_user_has_role('Owner'::public.role_name)
);

CREATE POLICY "client_companies_insert_staff"
ON public.client_companies FOR INSERT TO authenticated
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "client_companies_update_staff"
ON public.client_companies FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "positions_select_hr"
ON public.positions FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
    OR public.current_user_has_role('Owner'::public.role_name)
);

CREATE POLICY "positions_insert_staff"
ON public.positions FOR INSERT TO authenticated
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "positions_update_staff"
ON public.positions FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

-- Applicant intake and review. HR Manager and Owner do not own Applicant Review.
GRANT SELECT, UPDATE ON public.applicants TO authenticated;

CREATE POLICY "applicants_select_own"
ON public.applicants FOR SELECT TO authenticated
USING (profile_id = (SELECT auth.uid()));

CREATE POLICY "applicants_select_staff"
ON public.applicants FOR SELECT TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicants_update_staff"
ON public.applicants FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

GRANT SELECT, INSERT, UPDATE ON public.applicant_stage_history TO authenticated;

CREATE POLICY "applicant_stage_history_select_own"
ON public.applicant_stage_history FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.applicants AS applicant
        WHERE applicant.id = applicant_stage_history.applicant_id
          AND applicant.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "applicant_stage_history_select_staff"
ON public.applicant_stage_history FOR SELECT TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "applicant_stage_history_insert_staff"
ON public.applicant_stage_history FOR INSERT TO authenticated
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    AND created_by = (SELECT auth.uid())
);

CREATE POLICY "applicant_stage_history_update_staff"
ON public.applicant_stage_history FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

-- Shared profile-linked personal information. Applicants/workers see their own;
-- only HR Staff may correct the detailed record.
GRANT SELECT, INSERT, UPDATE ON public.personal_information TO authenticated;

CREATE POLICY "personal_information_select_own"
ON public.personal_information FOR SELECT TO authenticated
USING (profile_id = (SELECT auth.uid()));

CREATE POLICY "personal_information_select_staff"
ON public.personal_information FOR SELECT TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "personal_information_insert_staff"
ON public.personal_information FOR INSERT TO authenticated
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "personal_information_update_staff"
ON public.personal_information FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

-- Worker record and deployment history. Owner is read-only; Staff and Manager
-- are operational. No DELETE policy is intentionally defined.
GRANT SELECT, INSERT, UPDATE ON public.employees, public.deployment,
    public.employee_requirements TO authenticated;

CREATE POLICY "employees_select_own"
ON public.employees FOR SELECT TO authenticated
USING (profile_id = (SELECT auth.uid()));

CREATE POLICY "employees_select_hr"
ON public.employees FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
    OR public.current_user_has_role('Owner'::public.role_name)
);

CREATE POLICY "employees_insert_operational_hr"
ON public.employees FOR INSERT TO authenticated
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "employees_update_operational_hr"
ON public.employees FOR UPDATE TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
)
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "deployment_select_own"
ON public.deployment FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.employees AS employee
        WHERE employee.id = deployment.employee_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "deployment_select_hr"
ON public.deployment FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
    OR public.current_user_has_role('Owner'::public.role_name)
);

CREATE POLICY "deployment_insert_operational_hr"
ON public.deployment FOR INSERT TO authenticated
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "deployment_update_operational_hr"
ON public.deployment FOR UPDATE TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
)
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "employee_requirements_select_own"
ON public.employee_requirements FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.employees AS employee
        WHERE employee.id = employee_requirements.employee_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "employee_requirements_select_hr"
ON public.employee_requirements FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
    OR public.current_user_has_role('Owner'::public.role_name)
);

CREATE POLICY "employee_requirements_insert_operational_hr"
ON public.employee_requirements FOR INSERT TO authenticated
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "employee_requirements_update_operational_hr"
ON public.employee_requirements FOR UPDATE TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
)
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

-- Employee-owned detail tables. Agency Owner receives aggregates through
-- shaped server endpoints, not direct access to personal identifiers.
GRANT SELECT, INSERT, UPDATE ON public.government_identifiers,
    public.educational_background, public.employment_history TO authenticated;

CREATE POLICY "government_identifiers_select_own"
ON public.government_identifiers FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.employees AS employee
        WHERE employee.id = government_identifiers.employee_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "government_identifiers_select_operational_hr"
ON public.government_identifiers FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "government_identifiers_insert_staff"
ON public.government_identifiers FOR INSERT TO authenticated
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "government_identifiers_update_staff"
ON public.government_identifiers FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "educational_background_select_own"
ON public.educational_background FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.employees AS employee
        WHERE employee.id = educational_background.employee_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "educational_background_select_operational_hr"
ON public.educational_background FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "educational_background_insert_staff"
ON public.educational_background FOR INSERT TO authenticated
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "educational_background_update_staff"
ON public.educational_background FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "employment_history_select_own"
ON public.employment_history FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.employees AS employee
        WHERE employee.id = employment_history.employee_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "employment_history_select_operational_hr"
ON public.employment_history FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "employment_history_insert_staff"
ON public.employment_history FOR INSERT TO authenticated
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "employment_history_update_staff"
ON public.employment_history FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

-- Private file metadata and generated-document registry.
GRANT SELECT, INSERT, UPDATE ON public.file_assets, public.generated_documents TO authenticated;

CREATE POLICY "file_assets_select_own"
ON public.file_assets FOR SELECT TO authenticated
USING (uploaded_by = (SELECT auth.uid()));

CREATE POLICY "file_assets_select_operational_hr"
ON public.file_assets FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "file_assets_insert_staff"
ON public.file_assets FOR INSERT TO authenticated
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    AND uploaded_by = (SELECT auth.uid())
);

CREATE POLICY "file_assets_update_staff"
ON public.file_assets FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

CREATE POLICY "generated_documents_select_own"
ON public.generated_documents FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.employees AS employee
        WHERE employee.id = generated_documents.employee_id
          AND employee.profile_id = (SELECT auth.uid())
    )
);

CREATE POLICY "generated_documents_select_operational_hr"
ON public.generated_documents FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

CREATE POLICY "generated_documents_insert_staff"
ON public.generated_documents FOR INSERT TO authenticated
WITH CHECK (
    public.current_user_has_role('HR Staff'::public.role_name)
    AND generated_by = (SELECT auth.uid())
);

CREATE POLICY "generated_documents_update_staff"
ON public.generated_documents FOR UPDATE TO authenticated
USING (public.current_user_has_role('HR Staff'::public.role_name))
WITH CHECK (public.current_user_has_role('HR Staff'::public.role_name));

-- User notifications. Creation is server-only; users may only read/update
-- their own rows.
GRANT SELECT, UPDATE ON public.notifications TO authenticated;

CREATE POLICY "notifications_select_own"
ON public.notifications FOR SELECT TO authenticated
USING (receiver_id = (SELECT auth.uid()));

CREATE POLICY "notifications_update_own"
ON public.notifications FOR UPDATE TO authenticated
USING (receiver_id = (SELECT auth.uid()))
WITH CHECK (receiver_id = (SELECT auth.uid()));

-- Audit rows are server-created. Staff and Manager may inspect them; Owner
-- receives only server-shaped summaries.
GRANT SELECT ON public.logs TO authenticated;

CREATE POLICY "logs_select_operational_hr"
ON public.logs FOR SELECT TO authenticated
USING (
    public.current_user_has_role('HR Staff'::public.role_name)
    OR public.current_user_has_role('HR Manager'::public.role_name)
);

-- Development smoke-test table is never exposed through the Data API.
REVOKE ALL ON TABLE public.test_connection FROM anon;
REVOKE ALL ON TABLE public.test_connection FROM authenticated;
