# Dev database — migration apply plan (APPROVED by Gar 2026-11-30; APPLIED 2026-11-30)

Target: the Supabase project in `server/.env` (confirmed **dev** by Gar, 2026-11-30).

## Current state (read-only probes, 2026-11-30)

Applied: `00001_initial_schema`, `00003_password_change_tracking`.
Missing: `00002`, `20261117…`, and every `20261126…_tmj_121_*` migration.

## Order

Run each file whole, **as its own query** (not one combined paste), in this order, stopping on the first
error. One combined run rolls everything back on any error; on 2026-11-30 the first attempt failed
with `42501 must be owner of table objects` in `00002` and nothing was applied. `00002` now skips its
legacy Supabase Storage statements with a NOTICE when the role lacks ownership (fix `see git log`).

1. `migrations/00002_applicant_documents.sql`
2. `migrations/20261117032355_add_applicant_profile_fields.sql`
3. **`migrations/20261126102900_tmj_121_reconcile_00002_applicant_tables.sql`** (approved; moved
   into `migrations/`). Without it, step 7 fails on duplicate policy names and leaves
   applicants able to edit their own document review status.
4. `migrations/20261126102446_tmj_121_authorization_hardening.sql`
5. `migrations/20261126102551_tmj_121_profiles_authorization.sql`
6. `migrations/20261126102643_tmj_121_public_table_rls.sql`
7. `migrations/20261126102922_tmj_121_document_lifecycle_schema.sql`
8. `migrations/20261126103247_tmj_121_submit_application.sql`
9. `migrations/20261126103431_tmj_121_worker_integrity.sql`
10. `migrations/20261126103526_tmj_121_handle_new_user_hardening.sql`
11. `migrations/20261126103556_tmj_121_updated_at_hardening.sql`
12. `migrations/20261126103630_tmj_121_submit_worker_requirement.sql`

(Step 3 sorts between 3 and 4 by timestamp; listed in execution order above for clarity —
it only needs to run after 00002 and before the lifecycle migration.)

## How

Claude cannot run DDL here: the CLI is installed but the project is not linked and there is no
database password in the repo. Either:

- **SQL editor:** paste each file in order, or
- **CLI:** `supabase link --project-ref <ref>` (asks for the DB password), then
  `supabase migration list` to confirm what the remote history records before `supabase db push`.
  If the dev database was built from the SQL editor, its migration history table may be empty, and
  `db push` would try to re-run `00001`/`00003`; check `migration list` first.

## Risks

- `worker_integrity` merges the demo duplicate worker (`DEMO-EMP-001` into `TMJ-DEMO-WORKER`) and
  deletes the duplicate `employees` row, then adds a unique index on `employees.profile_id`. It raises
  if other duplicates exist.
- `public_table_rls` drops and replaces every policy on 18 tables; the current client and server code
  on this branch already targets those policies.
- The reconcile draft has not been executed against any database (no local Postgres here). Review it
  and run it first on a throwaway branch/database if one is available.

## Verify after applying

- `node --env-file=server/.env` read-only probes (full selects, not `head`) for
  `employees.archived_at`, `applicant_documents.review_status`, `deployment_contract_extensions`.
- Log in as the seeded demo accounts and walk: Deployment Records list, archive/restore, extend,
  Applicant Review, applicant portal.

## Result — applied 2026-11-30 (dev, project `uglqkrgqtjmkrmqvzfez` / TMJ_Core)

Applied by Claude through the Supabase connector, one migration per call, with Gar's approval in chat.
All 12 succeeded; no errors. (Two earlier manual attempts never reached TMJ_Core: the first rolled back on
`42501 must be owner of table objects`, fixed in `00002`; the second was not visible in TMJ_Core.)

Verified afterwards:
- Database: 4/4 new columns present, 26 public tables, one `submit_application(jsonb)` and one
  `submit_worker_requirement(uuid,uuid)`; `applicant_documents` has only the three least-privilege policies.
- Demo merge: `DEMO-EMP-001` folded into `TMJ-DEMO-WORKER` (employees 11 → 10, its deployment moved, 3 total);
  no duplicate profiles remain.
- API (after `notify pgrst, 'reload schema'`): all 11 PostgREST probes pass, including the
  `profiles!profile_id` / `profiles!archived_by` embeds; an unhinted `profiles!inner` embed now returns
  PGRST201, confirming the hint fix was required. The server's deployment-list, archived-list, and analytics
  query shapes all run.

Migration history caveat: the connector recorded these under new versions (`20261130130624` …
`20261130131215`), not the repo filenames. `supabase db push` would therefore see the repo files as
unapplied; do not run it against TMJ_Core without reconciling the history first.

Security advisor (post-apply):
- `public.rls_auto_enable()` — pre-existing, not from this repo — is a SECURITY DEFINER function executable
  by `anon`. Recommend revoking EXECUTE from anon/authenticated (governed; awaiting Gar).
- Leaked-password protection is disabled in Supabase Auth (governed setting; awaiting Gar).
- Expected/intended: `test_connection` RLS without policies; the three RPCs callable by signed-in users
  (each checks the caller's role internally).
