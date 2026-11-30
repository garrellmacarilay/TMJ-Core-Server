-- ============================================================================
-- GOVERNED CHANGE — APPROVED by Gar 2026-11-30 for the dev database (schema migration + RLS)
-- 20261126102900_tmj_121_reconcile_00002_applicant_tables.sql
-- ============================================================================
--
-- Intended position: in server/supabase/migrations/, AFTER 00002/00003/20261117
-- and BEFORE 20261126102922_tmj_121_document_lifecycle_schema.sql (the
-- timestamp above sorts there). Gar approved the draft and the dev apply order
-- on 2026-11-30; production rollout remains a separate approval gate.
--
-- Why: 00002 creates applicant_documents, applicant_legal_information,
-- applicant_educational_background and applicant_employment_history. The
-- TMJ-121 lifecycle migration re-declares them with CREATE TABLE IF NOT EXISTS
-- (a no-op once 00002 ran) and then:
--   1. CREATE POLICY "applicant_documents_select_own",
--      "applicant_education_select_own", "applicant_employment_select_own"
--      — same names as 00002 policies, so the migration ERRORS.
--   2. Expects applicant_documents.version_number / is_current /
--      review_status / rejection_reason / reviewed_by / reviewed_at /
--      supersedes_document_id / updated_at — 00002 has none of them.
--   3. Leaves 00002's permissive policies in place (applicant_documents_update_own
--      plus FOR ALL *_all_hr for Owner/Manager). With the lifecycle UPDATE
--      grant, an applicant could set review_status = 'Verified' on their own
--      documents.
--   Also: 00002 attaches set_updated_at() to applicant_documents, which has
--   no updated_at column, so any UPDATE on that table fails today.
--
-- What this does (idempotent; safe on a database where the tables don't exist):
--   * Drops every existing policy on the four tables (the lifecycle migration
--     then creates the least-privilege set).
--   * Brings applicant_documents to the lifecycle shape: adds the missing
--     columns and constraints, tightens requirement_id / file_asset_id to
--     NOT NULL (refuses if NULL rows exist — backfill first), and switches
--     foreign keys to ON DELETE RESTRICT (US-3.11: no cascading hard deletes).
--   * Switches the other three tables' applicant_id FKs to ON DELETE RESTRICT.
--
-- Data: no rows are deleted or rewritten. Existing documents become version 1,
-- current, review_status 'Submitted'.
--
-- Rollback: policies are recreated by re-running 00002 policy blocks; the
-- added columns can be dropped (ALTER TABLE ... DROP COLUMN) and FKs re-added
-- with ON DELETE CASCADE/SET NULL. No data loss in either direction except
-- review metadata written after this migration.
-- ============================================================================

DO $$
BEGIN
    CREATE TYPE public.document_review_status AS ENUM (
        'Submitted', 'Verified', 'Rejected', 'Superseded'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END;
$$;

-- 1. Remove 00002's policies on the four applicant intake tables.
DO $$
DECLARE
    policy_row record;
BEGIN
    FOR policy_row IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = ANY (ARRAY[
              'applicant_documents', 'applicant_legal_information',
              'applicant_educational_background', 'applicant_employment_history'
          ])
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
            policy_row.policyname, policy_row.schemaname, policy_row.tablename);
    END LOOP;
END;
$$;

-- 2. applicant_documents → lifecycle shape (only if 00002 created it).
DO $$
BEGIN
    IF to_regclass('public.applicant_documents') IS NULL THEN
        RETURN; -- fresh database: the lifecycle migration creates it.
    END IF;

    IF EXISTS (SELECT 1 FROM public.applicant_documents
               WHERE requirement_id IS NULL OR file_asset_id IS NULL) THEN
        RAISE EXCEPTION 'applicant_documents has rows without requirement_id or file_asset_id; backfill them before applying this migration';
    END IF;

    ALTER TABLE public.applicant_documents
        ADD COLUMN IF NOT EXISTS version_number integer NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS is_current boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS review_status public.document_review_status NOT NULL DEFAULT 'Submitted',
        ADD COLUMN IF NOT EXISTS rejection_reason text,
        ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
        ADD COLUMN IF NOT EXISTS supersedes_document_id uuid REFERENCES public.applicant_documents(id) ON DELETE RESTRICT,
        ADD COLUMN IF NOT EXISTS updated_at timestamptz;

    ALTER TABLE public.applicant_documents
        ALTER COLUMN requirement_id SET NOT NULL,
        ALTER COLUMN file_asset_id SET NOT NULL;

    ALTER TABLE public.applicant_documents
        DROP CONSTRAINT IF EXISTS applicant_documents_applicant_id_fkey,
        DROP CONSTRAINT IF EXISTS applicant_documents_requirement_id_fkey,
        DROP CONSTRAINT IF EXISTS applicant_documents_file_asset_id_fkey,
        DROP CONSTRAINT IF EXISTS chk_applicant_document_version,
        DROP CONSTRAINT IF EXISTS chk_applicant_document_rejection;

    ALTER TABLE public.applicant_documents
        ADD CONSTRAINT applicant_documents_applicant_id_fkey
            FOREIGN KEY (applicant_id) REFERENCES public.applicants(id) ON DELETE RESTRICT,
        ADD CONSTRAINT applicant_documents_requirement_id_fkey
            FOREIGN KEY (requirement_id) REFERENCES public.requirements(id) ON DELETE RESTRICT,
        ADD CONSTRAINT applicant_documents_file_asset_id_fkey
            FOREIGN KEY (file_asset_id) REFERENCES public.file_assets(id) ON DELETE RESTRICT,
        ADD CONSTRAINT chk_applicant_document_version CHECK (version_number > 0),
        ADD CONSTRAINT chk_applicant_document_rejection
            CHECK (review_status <> 'Rejected' OR nullif(btrim(rejection_reason), '') IS NOT NULL);
END;
$$;

-- 3. Other intake tables: applicant_id must not cascade-delete history.
DO $$
DECLARE
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'applicant_legal_information', 'applicant_educational_background', 'applicant_employment_history'
    ]
    LOOP
        IF to_regclass('public.' || table_name) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', table_name, table_name || '_applicant_id_fkey');
            EXECUTE format(
                'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (applicant_id) REFERENCES public.applicants(id) ON DELETE RESTRICT',
                table_name, table_name || '_applicant_id_fkey'
            );
        END IF;
    END LOOP;
END;
$$;
