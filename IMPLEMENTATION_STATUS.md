# TMJ Core — Implementation Status

Baseline assessment: 2026-11-30. Branch `agent/tmj-121-rbac-rls-completion`.
Repo is a **single git repo** (client/ and server/ share one root and one remote,
`origin` = TMJ-Core-Server.git), not two repos as AGENTS.md §11 assumes.

Status values: Done / Partial / Missing / Gated (governed change, needs Gar's approval).
"Done" here means code exists and is wired to a real API; formal reviewer verdicts
are still pending for most items (see `.agent/state.json`).

## Checks at baseline

| Check | Result |
|---|---|
| `server`: `tsc` build | Pass |
| `server`: `node --test` applicant service | Pass (2/2) after updating stale upload assertions |
| `server`: marketing.routes.test.ts | Fails to run under plain `node --test` (TS file, no runner configured) |
| `client`: `tsc --noEmit` | Pass |
| `client`: `node --test` | Pass (61/61) |
| `TESTING.md` | Missing; no `test` script in either package.json |

Update 2026-12-04: `server` now has `npm run check`, which runs every `scripts/check-*.mjs` (11/11 pass). Nine of them had gone stale after the permission-matrix, audit and compliance-view changes and were repaired. Their live sections need a signed-in HR Manager: set `TMJ_CHECK_EMAIL` and `TMJ_CHECK_PASSWORD` (for example the seeded demo account) in your shell; without them only the static checks run, and each script says so. Unit tests: `npm test` in `server/` (51 pass) and in `client/` (82 pass).

## Git

| Commit | Push |
|---|---|
| `eede0d1` feat(storage): store applicant uploads in private B2 | Pushed to `origin/agent/tmj-121-rbac-rls-completion` |
| fix(client/icons): replace expired Figma icon URLs with local SVGs | see `git log` |

## Cross-cutting findings

- **Routing**: client uses one `/` route with a `view` state switch in `App.tsx`; there are no per-page URLs.
- **Icons**: Fixed 2026-11-30. 46 references loaded expired `figma.com/api/mcp/asset/...` URLs (all 404), so icons
  were broken in DeploymentRecords, Dashboard (HR Staff), UserAccounts, MasterList, and adminNavigation. They now use
  local verified assets (`archived-workers-4041/`, `applicants-6583/`, `manager-dashboard/`) plus 9 new vector SVGs
  from Figma 10:4538 in `client/public/images/deployment-records-4538/`. No remote icon URLs remain.
  Still open: icons are per-screen folders, not a central `<Icon>` component; some duplicate SVGs across folders.
  Not yet checked visually in a browser.
- **Synthetic data**: Removed 2026-11-30 (`3aa8947`). ApplicationReview no longer falls back to a demo
  "Michael Torres" when the queue fails; it shows the error state. Real applicants show initials instead of
  stock Figma photos (`applicants-6583/applicant-*.png` are now unused).
- **B2 previews**: HR review now signs `storage_provider = 'b2'` documents with B2 (`1c743f3`); older Supabase
  Storage assets still use Supabase signing.
- **Browser test caveat**: on this machine `client/tests/staff-applicants.browser.js` fails its pixel-geometry
  checks (240px sidebar, 70px row, collapse icon size) on the old code as well. The behavior checks pass when those are skipped.
- **Pending-review migrations** (not applied): `00004_generated_documents_rls.sql`, `00005_no_hard_delete_records.sql`.

## Module matrix

| Role | Module | Component | Figma | Frontend | Backend | Notes / Blocker |
|---|---|---|---|---|---|---|
| Global | Notifications | Modal | 10:2873 | Done: live data for Owner/Manager/Staff (`e8dbf74`, `cf46538`) | Done: `GET /api/notifications`, `PATCH /:id/read`, `PATCH /read-all` (`8c2e82b`) | Few events create notifications yet (only applicant decisions); per-item mark-read UI and bell unread badge not built |
| Global | Profile Menu → My Account | Modal + Page | 10:3676 | Done: edit own name, change password (verifies current); HR-maintained fields labelled read-only (`4a30bb9`) | Done: `PATCH /api/auth/me` (account:self, identity columns only) (`a46a8c1`) | Profile photo upload not built |
| Owner | Dashboard | Page | 10:3218 | Done (OwnerDashboard) | Done (`/employees/analytics`) | |
| Owner | Contract Renewal | Page | 10:4288 | Done | Done: `requirePermission('contracts:view')` (`4350313`) | |
| Owner | Reports | Page | 10:3361, 3693, 3727, 3721 | Done: client filter, 30–60 day renewals table, CSV export, print/Save-as-PDF (`da03f31`) | Done (analytics snapshot) | No date-range/frequency filter: the analytics feed is a current snapshot only |
| Manager | Dashboard | Page | not linked | Done (ManagerDashboard) | Done (analytics) | |
| Manager | Contract Renewal | Page | not linked | Done: role-aware sidebar, dashboard "View All" link (`55979dd`, `c99d729`) | Done | |
| Manager | Deployment Records | Page | 10:4972 … 10:4997 | Partial (DeploymentRecords) | Partial: list/create/update/archive exist | Filters/sort/pagination server-side unverified |
| Manager/Staff | Archive + Archived Workers + Restore | Page + Modals | 10:4041, 10:4418 | Done: reason-required archive modal, archived list with reason/date/archiver, working restore (`301f89a`, `bff331b`) | Done: `PATCH /employees/:id/archive`, `/restore`, `GET /employees?archived=true` (`92854f4`, `67502c5`) | Needs TMJ-121 `worker_integrity` migration in the database. Figma 10:4418 says "permanent delete"; replaced with soft-archive copy per US-3.11 |
| Manager/Staff | Extend Contract | Modal | 10:5048 | Done (`fe4bf03`, `bff331b`) | Done: `POST/GET /employees/:id/contract-extensions` (`92854f4`) | Needs the same migration. Figma marks the reason optional; the TMJ-121 schema requires it. Two writes with compensation, not one transaction (`ponytail:` note) |
| Manager | User Accounts + Add/Edit | Page + Modals | 10:3941, 3891, 3916 | Done (UserAccounts) | Done (`/auth/users*`, `users:manage`) | Icons remote |
| Manager | Reports | Page | 10:4103 | Done (shared OwnerReports, Manager sidebar) | Done | Same snapshot limit as Owner |
| Worker | Dashboard | Page | 10:2608 | Done (WorkerDashboardView) | Done (`/worker/dashboard`) | |
| Worker | Contract History / View / Reupload | Modals | 10:2508, 2578, 2356 | Partial | Partial: submit_worker_requirement migration exists, no reupload route | TMJ-121 scope |
| Staff | Dashboard + Contract Renewals | Page | 10:6444, 10:6018 | Done | Done (contracts:view) | |
| Staff | Worker Records / Worker Profile | Page | 10:5203, 10:6801 | Partial (StaffWorkerDetails, TMJ-114/118 in progress) | Done (`/employees`, `/employees/:id`) | |
| Staff | Add Records | Page | 10:5121? | Partial | Done (POST `/employees`) | |
| Staff | Client Factories / Client Workers | Pages | 10:5160, 10:5189 | Done: add/edit client factories in Master Lists (`2c803ea`) | Done: `/api/employees/catalog/companies` (catalog:manage, audited, no delete) (`d3be9a9`) | Client Workers drill-down page not separate from Master Lists |
| Staff | Import Excel | Modal | 10:7182? | Done: workers:import (HR Staff only), template download, Check file then Import, all-or-nothing upsert by Employee No, encrypted IDs, audit rows without ID values | Done | Done (2026-12-04): migration 20261204083532, POST /employees/import/preview and /commit, ImportExcelModal; verified live with synthetic data |
| Staff | Master List of Positions | Page | 10:5944? | Done: Positions tab, add/edit, activate/deactivate (`2c803ea`) | Done: `/api/employees/catalog/positions` (`d3be9a9`) | |
| Staff | Generate COE | Modal | 10:7175? | Done (CoePreviewModal) | Done (`/employees/:id/coe`) | Pending-review RLS migration 00004 |
| Staff | Generate ID | Modal | 10:7166? | Done (IdCardPreviewModal) | Done (`/employees/:id/id-card`) | |
| Staff | Dispatch Slip / Dispatch Form | Modal + Page | 10:7273, 10:5742? | Slip: Done (2026-12-09, Print Slip, 58mm browser print). Dispatch Form: Missing | Slip: Done (`POST /employees/:id/dispatch-slip`, documents:generate, audited). Dispatch Form: Missing | Slip un-gated with Gar's approval (2026-12-09). Open: Factory HR Manager name and "Verified by TMJ" note not printed (no data source/rule); Dispatch Form flow unresolved (TMJ-114) |
| Staff | Applicants + Approve/Reject | Page + Modals | 10:6583, 6572, 6560 | Done (TMJ-116) | Done (`/applicants/review*`) | |
| Staff | Applicant Review + doc modals | Page + Modals | 10:6636, 6923, 7122, 7143 | Done (live data; document reject persisted, `f734fcf`) | Done: `POST /api/applicants/review/:id/documents/:documentId/reject` (`39cc81a`) | Applicant sees rejection in portal (`1b5b713`) |
| Applicant | Application Form 1/2, Upload, Review & Submit | Pages + Modals | 10:1603, 10:1986 | Done (ApplicantApplicationForm, TMJ-031) | Done (`/applicants/me`, upload, submit) | Upload now B2 (`eede0d1`) |
| Applicant | Applicant Portal | Page | 10:7794 | Partial: per-group status from real review data and rejection reasons (`1b5b713`) | Done for reads; `/me` and `/me/documents` fixed to use the caller token (`1bd0d92`) | Re-upload after rejection: needs a new version row + supersede, but applicants have no INSERT grant on `applicant_documents`, so it needs a server/RPC path (check governed scope). Application decision card with rejection reason done (`45a7ce2`, `2174488`) |

`?` = node mapping inferred from the prompt's grouping, not yet verified in Figma.

## Decisions 2026-11-30 (Gar, in chat)

- Archive / restore / contract-extension endpoints: **build now** on the TMJ-121 schema and permissions.
- Contract Renewals: **switch** to `requirePermission('contracts:view')` (Owner, Manager, Staff).
- `pending-review/00004`, `00005`: **retire** as superseded by TMJ-121; **draft** (not apply) the 00002 ordering fix.
- 00002 reconcile migration + dev apply order: **approved**; `migrations/20261126102900_tmj_121_reconcile_00002_applicant_tables.sql`, plan in `server/supabase/APPLY_PLAN_dev.md`. Gar applies to dev; production is a separate gate.
- Applicant re-upload: **draft** a server-side versioned re-upload endpoint. Applicant notifications: **not approved**.
- Still undecided: Dispatch Slip/Form flow. (`compliance_status` decided 2026-12-04: computed in the database on read, no trigger.)

## Gated items needing Gar's decision (original list)

1. Archive-restore, archived list, and contract-extension endpoints (TMJ-107 kept these as proposals).
2. Opening Contract Renewals to Manager and Staff (RBAC change; TMJ-121 approval mentions it, but the route still says Owner-only).
3. Dispatch Slip / Dispatch Form flow (marked unresolved).
4. Applying pending-review migrations 00004 and 00005.
5. Decided 2026-12-04: `compliance_status` is computed in the database on read (no stored column, no trigger). The database view `employee_compliance` was applied the same day.

## Session 2026-11-30 (late) — "finish it now"

Built, tested, committed, and pushed (branch `agent/tmj-121-rbac-rls-completion`):
- Role-aware portal sidebar shared by Owner / Manager / Staff / Worker pages (`55979dd`).
- Contract Renewals reachable by Owner, HR Manager, HR Staff (`c99d729`).
- Client factory and position catalogue: server (`d3be9a9`), hooks (`a1a393e`), modal (`f172644`), Master Lists UI (`2c803ea`).
- My Account: name + password (`a46a8c1`, `4a30bb9`).
- Applicant rejected-document re-upload — **DRAFT, needs Gar's approval before merge** (server `4d21e60`, portal `476f47a`).
  Service-role writes after caller-token ownership checks; two writes compensated in code, not one transaction.
- Reports: client filter, renewals table, CSV export, print-to-PDF (`da03f31`).

Checks: server tsc + 25 tests; client tsc + 69 tests + build; applicant browser test passes in full
(including the re-upload path, which caught and fixed a disappearing-confirmation bug). Not run: browser
tests for Master Lists, My Account, Reports; nothing exercised with a signed-in user against TMJ_Core.

## Signed-in walkthrough on dev — 2026-12-01

HR Manager (`admin@tmj-demo.com`, Gar signed in, Claude drove the browser pane), against TMJ_Core:
- Reports, Contract Renewals, Deployment Records, Archived Workers, User Accounts: load with real data, no console errors.
- Extend contract (approved write): Demo Worker 10 to 2027-04-30; history row "Walkthrough test"; audited.
- Archive then restore (approved writes): archived with reason, listed with archiver "Demo Admin"; restored,
  `archived_at` null, deployment stays `Ended` by design. DB and `logs` (extend, archive, restore) confirmed.
- Bugs found and fixed on this branch: Tailwind v4 entry missing, so no utility classes were generated (`8147253`;
  this was the cause of the "partly unstyled" browser-test screenshots); restyled dialogs lost accessible names (`211b9c9`);
  `/api/auth/users/roles` 500 under TMJ-121 (anon client, fixed with caller token, `d211982`).
- **Active Workers (Gar decided 2026-12-01: count deployed workers, `71c6b8a`):** now Active account, not archived,
  and at least one non-Ended deployment; the current-month trend uses the same rule. Live API returns 9 (was 10).

HR Staff (`staff@tmj-demo.com`):
- Dashboard, Records, Applicants, Applicant Review, Master Lists (employees, clients, positions): real data, no app errors.
- Add / edit / deactivate a position (approved writes): "Walkthrough Test Position", now Inactive; audited. One edit
  went into the name field by mistake (a pane click, not an app bug); corrected, and both versions are in `logs`.
- Reject Demo Applicant 05 (approved write): status Rejected with reason; the applicant notification row is created
  (confirms `8cf9a7c` against live RLS); audited. Document rejection not exercised: demo applicants have no documents.
- Fixed: Master Lists had no way in for HR Staff (`45d02ce`, link on Records); Records and Master Lists showed
  Trainee/Regular for workers whose deployment Ended (`1ce78de`, `2d7e64a`); employee master list used an arbitrary
  deployment instead of the newest (`90cee8f`); client master list counted deployment rows, not workers (`2d393a1`);
  Applicant Review ignored blood type (`81e7639`); decision dialog announced its title twice (`4d689dc`).
- **Needs Gar (governed, personal data):** Applicant Review "Email Address" is always blank. The email lives only in
  Supabase Auth; showing it to HR Staff needs a service-role lookup, which widens PII access. Not built.
- Noted, not fixed: `positions.updated_at` stays null after updates (no update trigger on that table).

Worker (`worker@tmj-demo.com`), read-only, no writes:
- **Blocker fixed:** every worker who signed in from the login page got Access Denied. The view stayed `login`, and
  the Employee branch only renders on `landing`. A new sign-in now resets to the role dashboard (`28891ab`).
- Fixed: compliance requirement names were blank and every document group said "Not assigned" (the server sent
  the nested embed, the portal reads `requirement_name` / `category`); the dashboard used a different "current
  deployment" rule than HR (contract_start vs newest row), so it said 9 days left instead of 58 (`a14a89e`);
  My Account left Employee ID, Position, Date Hired blank and showed the role as position (`22f8f66`); sign-out
  did not clear cached records, so the next account in the tab could briefly see them (`e03491c`); unnamed
  View buttons (`5493ff1`).
- Checked: requirement detail dialog, Contract History, notifications popover, My Account. All load, no app errors.
- **Approved 2026-12-01 (option A, name only):** Contract History showed "Assigned factory" because workers cannot read
  `client_companies` under TMJ-121. Draft with two options: `server/supabase/pending-review/2026-12-01-worker-client-factory-name.md`.
- Seed data note: TMJ-DEMO-WORKER has two overlapping active deployments (ABC to 2026-12-10, Demo Workforce to
  2027-01-28). All views now agree on the newest; the overlap itself is a data question, not changed.

Owner (`owner@tmj-demo.com`), read-only, no writes:
- Dashboard (9 active workers), Contract Renewals, Reports (filter, summary), notifications, My Account: load, no app errors.
- RBAC holds on the server: deployment records, master lists, user admin, applicant review all return 403 for the Owner.
- Fixed: with a client selected, Reports still showed agency-wide Active Workers / Factories / Contracts tiles
  (`f138b8d`); agency-wide-only tiles are now labelled "(all clients)".
- **Approved 2026-12-01 and built (`9844318`):** Owner "Recent History Logs" was always empty. `logs` RLS excludes the Owner
  by design ("server-shaped summaries"), but the summary was never built. Draft:
  `server/supabase/pending-review/2026-12-01-owner-history-summary.md`.

Walkthrough complete for HR Manager, HR Staff, Worker, Owner. Applicant role not walked (no applicant demo login).

## Remaining — cannot be finished without Gar

1. **Signed-in walkthrough on dev** — done for HR Manager, HR Staff, Worker, Owner (above). Open: applicant email in review (governed).
2. **Excel import** — template, duplicate rule, account-creation rule, and the parser dependency.
3. **Dispatch Slip / Dispatch Form** — flow still marked unresolved (open decision).
4. **`compliance_status`** — decided 2026-12-04 (computed on read in the database, no trigger). The database view `employee_compliance` is applied (2026-12-04); the server's worker list, overview and analytics now read it (2026-12-04). The list's compliance filter now runs before pagination (2026-12-04). Remaining: decide the label for workers with no requirement rows. Contract-expiry / document notifications need a scheduled check.
5. **User Stories 3.7/3.8** — open issue (AGENTS.md §6). **Facebook login scope** — decided 2026-12-29: Applicants and Deployed Workers only (TMJ-011). Remaining: publish the Facebook app in Meta, approve the signup-name migration, make account deletion work for applicants with submitted documents, and decide how to block Facebook login for the other three roles.
6. **Approve or reject the re-upload draft** (`4d21e60`, `476f47a`).
7. **Production rollout** of the 12 migrations + reconciling TMJ_Core's migration history (separate approval).
8. **Merge to `main`** — requires Gar's approval.
9. Leaked-password protection in Supabase Auth (Gar's call). Profile photo upload; shared icon component (not started).

## Next task

Notifications API (2026-11-30): self-scoped only, guarded by the existing `notifications:self` permission
plus the `notifications_*_own` RLS policies; no RBAC or schema change. The popover maps `notification_type`
Approval/Decline to Documents, Expiration/Reminder to Compliance, and Deployment to Dispatch. This also fixes the
worker view, which matched strings ("document", "dispatch") that the enum never contains.
Verified with unit tests and the mocked `notifications-popover.browser.js` (all 4 roles); not checked against
the live Supabase project.

Document rejection (2026-11-30): HR Staff only, uses existing columns and the
`applicant_documents_update_staff` RLS policy. Only current documents of Pending applications; it does not
change the application status. Optimistic check on `review_status`; audited. No applicant notification is
sent: Applicants lack `notifications:self`, and HR-caller inserts into `notifications` are blocked by the
TMJ-121 RLS. The existing application-decision notification in `decideApplication` hits the same block and
silently logs an error, which is a pre-existing bug to fix with a server-side insert.

**Migration-ordering risk (fix approved 2026-11-30, `20261126102900_tmj_121_reconcile_00002_applicant_tables.sql`; not yet run):** `00002_applicant_documents.sql` creates
`applicant_documents` without the review columns and creates a policy named `applicant_documents_select_own`.
The later lifecycle migration uses `CREATE TABLE IF NOT EXISTS` and `CREATE POLICY` with the same name, so on a
fresh database it would skip the new columns and then fail. The reconcile migration runs between them (see `server/supabase/APPLY_PLAN_dev.md`).

**Correction (2026-11-30):** an earlier note here said the configured database had the review columns. That
came from `head` probes, which report success even for missing tables. Full read-only queries show the database
in `server/.env` has **only `00001` and `00003`**: no `00002` (applicant documents and intake tables), no
`20261117` (blood type / trainings), and **no TMJ-121 migration at all**. So most TMJ-121-era code on this
branch (B2 `file_assets` columns, applicant document lifecycle, document rejection, applicant portal documents,
archive/restore/extension, the `archived_at` list filter) needs those migrations applied first. That is a
governed, separately-approved step. Until then the Deployment Records list errors against this database
(`employees.archived_at` does not exist).

**Resolved (2026-11-30):** with Gar's approval, all 12 migrations were applied to the dev project
`uglqkrgqtjmkrmqvzfez` (TMJ_Core) through the Supabase connector, with no errors. Database and API checks
pass, and the server's list, archived-list and analytics queries run. Details, the migration-history
caveat (`supabase db push` would re-run them), and two governed security-advisor findings
(`rls_auto_enable()` executable by anon, accepted by Gar 2026-11-30; leaked-password protection off) are in
`server/supabase/APPLY_PLAN_dev.md`. Not yet done: signed-in end-to-end checks with the demo accounts.

**Embed disambiguation (`92854f4`):** `worker_integrity` adds `employees.archived_by` as a second FK to `profiles`,
which makes PostgREST reject unhinted `profiles` embeds from `employees` (PGRST201). All six employee→profile
embeds now use `profiles!profile_id`; verified against the current database, and a test guards it.

**Dev-server rendering:** the staff-applicants browser screenshots render partly unstyled (tiny sidebar,
unstyled buttons). That probably explains the pixel-geometry check failures, rather than display scaling.
Resolved 2026-12-01: `globals.css` used Tailwind v3 directives under Tailwind v4, so no utilities were generated (`8147253`).

**Applicant portal (2026-11-30):** `/api/applicants/me` and `/me/documents` used the shared anon client.
TMJ-121 revoked all anon access to `profiles` and `applicants`, so against the real database real applicants would
get "profile could not be loaded" and never reach the portal. Fixed by reading with the applicant's token
(the `*_select_own` policies apply). The portal used to show a hardcoded "Uploaded" for every group; it now
derives Uploaded / Verified / Action needed / Not uploaded from current documents. `applicant-application-form.browser.js`
passes in full, after updating its stale "Hi, Demo" expectation to the email-prefix greeting from `cd433fe`.

**Decision notifications (2026-11-30, `8cf9a7c`):** `decideApplication` inserted notifications with the HR
caller token, which TMJ-121 RLS rejects ("creation is server-only"), so none were ever created. Every insert now
goes through `createNotification()` in `notification.service.ts`. It uses the service role only after the
triggering action is authorized, and it is non-fatal. Note: Applicants have no `notifications:self` permission
and the portal has no bell, so applicants still cannot *read* these rows. Exposing them is an RBAC change (governed).

**Application decision in portal (2026-11-30):** `/api/applicants/me` now returns the caller's own
`application` (number, status, date). `remarks` is returned only for Rejected applications, because it is the
rejection reason the applicant already receives in the decision notification. Other HR remarks stay
internal. Labels: Pending "Under review", Approved, Rejected "Not approved", Hired.

Non-gated options: (a) generate notifications
from more real events (contract expiry, document review). The `compliance_status` question is decided (computed on read, 2026-12-04), but expiry notifications still need a scheduled check.
