# Ralph Progress Log

This file tracks progress across iterations. Agents update this file
after each iteration and it's included in prompts for context.

## Codebase Patterns (Study These First)

*   **Supabase Schema:** Always query public tables via `sb.from('table_name')`.
*   **Authentication:** Applicant accounts are auto-profiled via trigger on `auth.users` insert.
*   **Forms:** Use `react-hook-form` + `zod` validation.
*   **Atomic Submissions:** Use `submit_application` RPC for multi-table intake.
*   **Role enforcement:** Identity-only `authenticate` middleware + inline `roles(name)` lookup in each controller. Reuse `requireRole(...)` from `server/src/shared/middleware/role.middleware.ts` instead of duplicating the Supabase query.
*   **Session timeout:** Client-side idle-timer via `useSessionTimeout()` in `client/src/modules/auth/hooks/useSessionTimeout.ts` — activity events reset the clock; a warning modal fires before forced `supabase.auth.signOut()`.
*   **Access denied:** `AccessDeniedView` in `client/src/modules/auth/components/AccessDeniedView.tsx` reuses the LoginForm brand panel + right visual panel so it matches the auth screens.
*   **Document generation (US-3.5+):** ID/COE/dispatch generation follows the `id-card.*` split in `server/src/modules/employees/services/` — `*.service.ts` (payload assembly + registry), `*.renderer.ts` (pdf-lib layout), `*.audit.ts` (audit write). Audit writes for generation events MUST use a per-request Bearer-token Supabase client (see below), and registry writes against `generated_documents` are best-effort until its RLS migration is approved (`server/supabase/pending-review/00004`). Client-side, `IdCardPreviewModal.tsx` renders the same `IdCardData` payload the server PDFs, so preview == print.
*   **PostgREST query grammar (US-3.9, verified against the live API):** (1) `.or()` CANNOT reference embedded columns — `or('profiles.last_name.ilike...')` fails PGRST100 even standalone; to OR across own + embed columns, run a first-phase query on the embedded table (`profiles.select('id').or(...)`), then fold the ids into the parent query as `profile_id.in.(...)` inside the parent's `or()`. (2) Dotted-path `.order('profiles.last_name')` also fails; use the `foreignTable` option: `.order('last_name', { foreignTable: 'profiles' })` — deep paths work too (`foreignTable: 'deployment.client_companies'`), but embed *aliases* must not appear in the path. (3) Sanitize any interpolated `.or()` value with `sanitizeOrFilterValue()` (`worker.service.ts`) — `,` `(` `)` `\` in user input restructure the filter grammar. (4) Chained `.ilike()` calls are AND semantics, never a substitute for `or()`. (5) CSV exports must apply the formula-injection guard in `client/src/shared/utils/exportCsv.ts` (leading `= + - @`/tab get a `'` prefix) — HR opens these in Excel.
*   **Master list endpoints (US-3.9):** `GET /api/employees/master/employees` and `GET /api/employees/master/companies` (`hr.controller.ts` + `worker.service.ts`) — sort columns validated against allow-lists (`EMPLOYEE_SORT_COLUMNS`/`CLIENT_SORT_COLUMNS`) mapped to PostgREST targets, direction 400s on invalid values, employee roster uses `deployment!left` so never-deployed workers appear, client rollups derive active/total workers from the `deployment(employee_id, status)` embed (PostgREST has no embed aggregates — count sorts full-fetch then JS-sort). Frontend: `MasterList.tsx` (two tabs, server-side sort headers, debounced search) + `useEmployeeMaster`/`useClientMaster` hooks.
*   **Audit trail writes (US-3.11):** `writeAuditLog({..., accessToken})` in `server/src/shared/utils/audit.ts` — ALWAYS pass the caller's Bearer token from route handlers; without it the insert uses the anon-key singleton and RLS (`auth.role() = 'authenticated'`) rejects it 42501, silently discarding the audit row. The token path is FATAL on failure (an unattributable mutation must not succeed); the no-token path stays best-effort for CLI/system contexts. Audit reads filter JSONB with `new_values->>employee_id.eq.<uuid>` (unquoted `->>` in `or()`); the `and(new_values->'employee_id',eq.…)`. form fails PGRST100.
*   **Admin login flow (US-4.0):** credential verification is owned by Supabase Auth (`signInWithPassword` client-side — no password material ever reaches Express). Privilege validation is `GET /api/auth/validate-hr-role` (`auth.controller.ts`), and the client gate lives in `App.tsx`: `hrRoleValidated` state (null=pending/true/false) sits ABOVE the management sub-view renders so Deployment Records / Application Review / Master List cannot bypass it; validated once per login via `auditedUserRef` keyed on user id (hourly token refreshes must NOT re-audit). The `Login` audit row is written by the validation endpoint under the caller's token, `.catch()`-tolerated — a read-path event must not block a session Supabase already committed (contrast: record mutations are fatal per US-3.11).
*   **Compliance badges (US-4.2):** badges are DERIVED ON READ, never stored — `summarizeRequirements()` + `deriveComplianceBadge()` in `worker.service.ts` are pure functions over the `employee_requirements` embed (`Failed` = any Expired, `At Risk` = any expiration_date within the 30-day window and not yet Expired, `Pending` = submitted/unverified docs, `Compliant` = all Verified). The `compliance_status` trigger design is an OPEN ISSUE (rules/AGENTS.md) — never write a badge to a column or add a trigger; recompute per read and let React Query invalidation refresh the UI (`useUpdateHrRequirement` invalidates `HR_COMPLIANCE_QUERY_KEY` too). Rollup endpoint: `GET /api/employees/compliance/overview` (reuses `listDeploymentRecords`; folds per-worker buckets into enterprise totals + `urgent_alerts`). Validation gotcha: anon `SELECT` on RLS-scoped tables returns ZERO ROWS, not an error (PGRST301 is for INSERT/UPDATE) — assert `data.length === 0`, not `error`.
*   **Persistent compliance alerts (US-4.4):** `GET /api/employees/compliance/alerts` (`getComplianceAlerts` in `worker.service.ts`) itemizes every document expiring in the critical **14–30 day band** (`[today+14, today+30)`; expired docs excluded — they're lapsed, reported by US-4.2's overview instead) with worker/requirement-name/expiration/days_remaining per alert. Alert state stays READ-DERIVED (same open-issue discipline as US-4.2 — no alert table, no trigger, no compliance_status write). Escalation tracking is CLIENT-side: `useComplianceAlerts` persists a first-seen timestamp per `employee_id:requirement_id` key in localStorage (`tmj-compliance-alert-history`), flags alerts `escalated: true` once unresolved for ≥24h (`ESCALATION_THRESHOLD_MS` — keeps the flag meaningful against window-focus refetches), and prunes resolved keys — the reconciliation runs inside `queryFn` (NOT `select`, which TanStack replays on every cache read and must stay pure). `useUpdateHrRequirement` invalidates `HR_COMPLIANCE_ALERTS_QUERY_KEY` so resolving a document drops its badge automatically.

---
## 2026-10-16 - US-4.4
- Implemented Persistent Compliance Alerts for Management end to end (backend + frontend) as a read-derived feature — no schema change, no alert table, no trigger (the `compliance_status` trigger design stays an open issue per rules/AGENTS.md; flagged, not resolved).
- **AC1 (detect 14–30 day expirations):** new `getComplianceAlerts()` in `worker.service.ts` — a self-contained employees query (same embed grammar as `listDeploymentRecords`, plus the `requirement:requirements!inner(name)` join so alerts carry the document name) that derives the critical-expiring band `[today+14, today+30)` from `employee_requirements.expiration_date`. Documents already expired are excluded (they are lapsed and reported by US-4.2's overview/urgent-alerts, not "critical expiring"). Each match is itemized: worker name, employee_no, company, requirement name, expiration_date, and `days_remaining` (capped at 29 so the badge never contradicts the documented `<30` band — reviewer SHOULD-FIX applied).
- **AC2 (persistent badges until resolved):** new `GET /api/employees/compliance/alerts` route (`hr.controller.ts` + `worker.routes.ts`, behind `requireRole(hrRoles)`, literal segment registered before `/employees/:id`). Because alerts are derived on read from `employee_requirements`, a badge remains active exactly as long as the underlying document is unresolved and disappears the moment HR verifies/re-issues it — persistence with no stored alert state. `useUpdateHrRequirement` now also invalidates `HR_COMPLIANCE_ALERTS_QUERY_KEY`, so resolving a document drops its badge without a manual refresh. `Dashboard.tsx` renders the itemized badge list (worker + requirement + days-left + company) with an unresolved count.
- **AC3 (escalation tracking):** `useComplianceAlerts` (in `useHrRecords.ts`) persists a first-seen timestamp per `employee_id:requirement_id` key to localStorage (`tmj-compliance-alert-history`). Alerts still present at least 24h (`ESCALATION_THRESHOLD_MS`) after first sight get `escalated: true` and are counted in `escalated_count`; resolved keys are pruned so re-flagging starts fresh if the document lapses again. The 24h threshold keeps the flag meaningful — a same-day re-check (window-focus refetch, remount) is not an escalation, a lapse that survives into a later working day is. The dashboard surfaces an "N escalated" counter chip and an ESCALATED marker on each aged badge. History survives page reloads — a lapse sitting on the dashboard for days keeps its escalation across sessions.
- **Files changed:** `server/src/modules/employees/services/worker.service.ts` (getComplianceAlerts), `server/src/modules/employees/types/index.ts` (ComplianceAlert, ComplianceAlertsResult), `server/src/modules/employees/controllers/hr.controller.ts` (complianceAlerts handler), `server/src/modules/employees/routes/worker.routes.ts` (route), `client/src/modules/employees/api/hr.api.ts` (types + fetchComplianceAlerts), `client/src/modules/employees/hooks/useHrRecords.ts` (useComplianceAlerts + invalidation), `client/src/modules/analytics/components/Dashboard.tsx` (persistent-alerts panel + Urgent Alerts KPI detail), `server/scripts/check-compliance-alerts.mjs` (new validation).
- **Quality gates:** server `tsc --noEmit` exit 0; client `tsc --noEmit` — 9 pre-existing baseline errors in unrelated files (Card, useApplicationForm, LoginForm, LandingPage, AlertBanner, DocumentUpload), 0 in any US-4.4 file; `vite build` ✓; `check-compliance-alerts.mjs` ALL PASS (source-scan: 14/30 window bounds, expired-doc exclusion, read-derived discipline, mutation invalidation, escalation persistence, route-order-before-/:id; LIVE: alerts roster embed with requirement-name join parses, anon read exposes zero rows); all four prior stories' check scripts still pass; server booted live — `/api/employees/compliance/alerts` resolves 401 at the auth boundary (not 404); `npx graphify hook-rebuild` clean (697 nodes, 1222 edges), no stray `server/.graphify/`.
- **Learnings:**
  - **`select` must stay pure in TanStack Query** — it replays on every cache read (including remounts and background-refetch replays), so side-effectful reconciliation (localStorage writes) belongs in `queryFn`, which runs once per actual fetch. Reviewer SHOULD-FIX applied; the reconciliation semantics are unchanged.
  - **ceil() can breach the band ceiling** — an expiration 29 days + 23 hours out ceil()s to 30, contradicting a "≥14, <30" documented band on the badge; `Math.min(29, …)` caps it. Same class of bug to watch in any window-based day math.
  - **Source-scan assertions can match comments** — `workerRoutes.indexOf("'/employees/:id'")` matched the *comment* "// …precedes '/employees/:id'" on the alerts route line, making a correct route order look wrong. Line-based scans must match the registration pattern (`workerRouter.get(`) and compare line indexes, not raw string indexes.
  - **Escalation-as-history is the governed-design answer:** the escalation criterion could be read as demanding a stored escalation table, but alert state must stay read-derived (same open issue as `compliance_status`). Persisting a first-seen timestamp client-side gives real persistence + escalation tracking with zero schema impact; the tradeoff (per-browser history) is documented at the hook, and a 24h escalation threshold keeps the flag from firing on same-day refetches. A server-side alert/escalation table would be a governed change to draft only with Gar's approval.
  - The first `getComplianceAlerts` draft reached for `requirements_raw` off `listDeploymentRecords` — which doesn't exist; that list query flattens requirements to a summary. A self-contained query with the requirements-name embed (the shape already live-verified for `getDeploymentRecord`) is the right unit; it also lets the alerts endpoint widen its embed later without touching the records list contract.
  - Reviewer verdict: **Approved with notes** (0 MUST-FIX; 2 SHOULD-FIX applied: select purity, days_remaining cap).
  - No commits created (engine commits automatically).
---
- **Verified complete (not newly implemented this iteration):** Multi-Criteria Record Filtering was already implemented in the working tree before this task started. Verified all three acceptance criteria against the live code and confirmed it meets them; no changes were needed.
- **AC1 (simultaneous multi-filter):** `DeploymentRecords.tsx` carries three independent filter states — `statusFilter` (Trainee/Regular/All), `companyFilter` (client factory, populated from `GET /api/employees/reference`), and `complianceFilter` (Compliant/Pending/At Risk/Failed/All). All three are passed together to `useHrRecords(...)`, which forwards them to `fetchHrRecords` as `search`/`status`/`company_id`/`compliance` query params on `GET /api/employees`. Server `HrController.list` reads all four from `req.query`, validates the compliance value against `COMPLIANCE_BADGES` (400 on an unknown badge), and forwards to `WorkerService.listDeploymentRecords`.
- **AC2 (real-time reactive list):** the query key in `useHrRecords` is `[HR_RECORDS_QUERY_KEY, params]` — every filter dimension is part of the key, so changing a filter is a distinct cache entry and React Query refetches reactively. The status/company filters are pushed into PostgREST (`eq('employment_status', ...)`, `eq('deployment.company_id', ...)`); the compliance filter is applied in JS after `deriveComplianceBadge` because the badge is derived on read and there is no stored column to query (consistent with US-4.2).
- **AC3 (clear/reset with one click):** the "Reset Filters" button clears all three filters in one handler and is disabled (greyed, cursor-not-allowed) when nothing is filtered, so it can't be a no-op trap.
- **Files changed:** none — implementation pre-existed. `git diff` confirms the US-4.3 changes are already in the tree (DeploymentRecords.tsx +48, hr.api.ts +6, useHrRecords.ts +9, hr.controller.ts +19, worker.service.ts +15).
- **Quality gates:** server `tsc --noEmit` exit 0; client `tsc --noEmit` — 9 pre-existing baseline errors in unrelated files (Card, useApplicationForm, LoginForm, LandingPage, AlertBanner, DocumentUpload), 0 in any US-4.3 file; `vite build` ✓; `npx graphify hook-rebuild` clean (685 nodes, 1198 edges).
- **Learnings:**
  - The stop-condition "already complete" path is real: the task landed on a tree where US-4.3 was already implemented (likely a prior interrupted iteration), so the right move was to verify against the acceptance criteria and report, not to re-implement.
  - Filter count accuracy: when the compliance filter is active the endpoint returns `count = filtered.length` rather than the PostgREST `count`, so the UI's "X of Y" stays honest; when it is inactive the true SQL count is preserved.
  - The compliance filter has to be a JS-side filter, not a PostgREST predicate — `deriveComplianceBadge` is a pure function over the `employee_requirements` embed and there is no stored `compliance_status` column (open issue per rules/AGENTS.md), so pushing it into the query would require a stored column or trigger, both of which are off-limits.
  - The pre-existing `listDeploymentRecords` search still uses the documented latent bug (`.or()` referencing embedded `profiles.*`/`deployment.*` columns → PGRST100 at runtime when search is used). It is untouched here — flagged, not silently fixed, same as US-3.9 recorded it.
---
## 2026-10-16 - US-4.2
- Implemented Automated Enterprise Compliance Monitoring (AC1/AC2/AC3) as a compute-on-read feature — no schema change, no trigger (the `compliance_status` trigger design stays an open issue per rules/AGENTS.md; flagged, not resolved).
- **AC1 (submitted vs missing):** `summarizeRequirements()` in `worker.service.ts` now derives `{total, verified, submitted, missing, expired, expiring_soon}` from the `employee_requirements` embed in `listDeploymentRecords` (embed widened from `employee_requirements(status)` to include `issue_date`/`expiration_date`). `missing = max(0, total − verified − submitted − expired)`.
- **AC2 (expired + upcoming lapses):** 30-day lapse window (`expiring_soon` = expiration_date in [today, today+30] and status ≠ Expired; rows already past their date but not yet marked Expired count as lapsed). Dashboard "Upcoming Renewals" + "Urgent Alerts" KPI + red contract-end highlighting in DeploymentRecords are now backed by the real API (hardcoded `renewals`/`history` placeholder arrays removed from `Dashboard.tsx`).
- **AC3 (badges auto-computed):** `deriveComplianceBadge()` — Failed/At Risk/Pending/Compliant — is a pure read-time function; new `GET /api/employees/compliance/overview` endpoint (`hr.controller.ts` + `worker.routes.ts`, behind `requireRole(hrRoles)`) folds per-worker badges into enterprise totals. `useUpdateHrRequirement` now also invalidates `HR_COMPLIANCE_QUERY_KEY`, so a requirement-status change refetches badges automatically. Dashboard.tsx consumes `useComplianceOverview()`; DeploymentRecords.tsx renders the server-derived `record.compliance` badge (no client-side guessing).
- **Quality:** server `tsc --noEmit` exit 0; client `tsc --noEmit` still the 9 pre-existing baseline errors (none new); `vite build` ✓. New validator `server/scripts/check-compliance-monitoring.mjs` (source-scan + live-API probes) — ALL CHECKS PASSED, including live embed-shape and RLS zero-row-exposure probes.
- **Learnings:**
  - Anon `SELECT` on RLS-scoped tables returns ZERO ROWS (no error, no PGRST301) — PGRST301 is the insert/update rejection; assert `data.length === 0` when testing read exposure.
  - Route-order matters: `/employees/compliance/overview` is a literal segment registered before `/employees/:id`, same pattern as `/employees/master/*`.
  - "Automatically compute and update" is satisfied by derived-on-read + React Query invalidation — do NOT convert to a stored column/trigger while the open issue stands; that's the governed TMJ-060 decision to draft only with Gar's approval.
---
- Verified authentication patterns and database schema for applicant onboarding.
- Confirmed profile creation trigger on user signup.
- Evaluated existing implementation and determined US-1.0 functionality is met by existing logic (auth service is implemented via Supabase SDK).
- **Learnings:**
  - Supabase automatically manages user authentication and triggers `public.profiles` insertion.
  - Rate limiting is active on the test environment.
---

## 2026-10-16 - US-2.0
- Implemented Deployed Worker Login with email/password and Facebook OAuth
- Created PasswordChangeForm component for first-time password change flow
- Added password change check after login via `/api/password-change-required` endpoint
- Backend endpoints already existed: `needsPasswordChange()` and `changePassword()` in auth service
- Updated App.tsx to handle password change flow with state management
- Database migration 00003 adds `password_changed_at` column to profiles (NULL = first login)
- **Files changed:**
  - `client/src/modules/auth/components/PasswordChangeForm.tsx` (new)
  - `client/src/app/App.tsx` (updated routing and password change flow)
- **Learnings:**
  - Frontend uses Supabase client for auth; backend uses Supabase Admin API for password updates
  - `password_changed_at` in profiles table tracks first login; NULL means first login with issued password
  - Supabase triggers auto-create profiles on user signup with role 'Applicant' by default
  - Facebook OAuth configured in Supabase Auth provider settings
  - LoginForm already had onLoginSuccess callback for post-login actions
---

## 2026-10-16 - US-2.2
- Built the Deployed Worker (Employee role) compliance portal UI as `WorkerDashboardView.tsx`.
- Wired `App.tsx` to render `WorkerDashboardView` for the `Employee` role (via `useRole()` hook), and the HR dashboard for all other roles.
- The view consumes the existing `/api/worker/dashboard` endpoint (`useWorkerDashboard` hook) and displays:
  - **Completed vs missing requirements checklist** — status pills (Verified / Pending / Submitted / Rejected / Expired) per requirement, plus a compliance progress ring (verified count of total).
  - **Expiration dates for contracts and clearances** — contract end date shown in the Deployment section, and each requirement's issue date and expiration date in the checklist table.
  - **All government IDs and clearances** — SSS, PhilHealth, Pag-IBIG, and TIN numbers in a dedicated grid; requirement rows (NBI, Barangay, Diploma, ID Front/Back, etc.) in the checklist table.
- Added a profile tab (personal information) and notifications tab (with mark-as-read mutation).
- **Files changed:**
  - `client/src/modules/employees/components/WorkerDashboardView.tsx` (new)
  - `client/src/app/App.tsx` (role-based dashboard routing)
- **Learnings:**
  - The backend `/api/worker/dashboard` endpoint already returned `requirements`, `government_identifiers`, and `deployment` — US-2.1 had built the data contract but no UI consumed it. US-2.2 is purely a frontend story.
  - `useRole()` lives at `client/src/employees/hooks/useRole.ts` (the `client/src/employees/` path is the tracked canonical location; `client/src/modules/employees/` is a duplicate mirror added in the US-2.1 commit). Import via `@/employees/hooks/useRole`.
  - The `App.tsx` `checkingPassword` state is declared but never read — a pre-existing TS6133 warning from US-2.0, not introduced by this change.
  - `tsc --noEmit` passes for all new files; `vite build` succeeds.
  - No ESLint config exists in this repo — the project relies on TypeScript typecheck + production build as its quality gate.
---

## 2026-10-16 - US-3.0
- Implemented HR Staff login access control and session timeout for the administrative portal.
- **Backend:** added `requireRole(...)` RBAC middleware in `server/src/shared/middleware/role.middleware.ts` (reusable, mirrors the inline `roles(name)` pattern already used in `worker.controller.ts`), and added `GET /api/auth/validate-hr-role` on the existing auth router (`auth.controller.ts` + `auth.routes.ts`) to confirm a session belongs to an HR operational role (`HR Staff`, `HR Manager`, `Owner`).
- **Frontend:** `App.tsx` now routes by role — `Employee` → `WorkerDashboardView`, `HR Staff`/`HR Manager`/`Owner` → admin `Dashboard`, any other authenticated role → `AccessDeniedView` (new `client/src/modules/auth/components/AccessDeniedView.tsx`). Added `useSessionTimeout` hook (`client/src/modules/auth/hooks/useSessionTimeout.ts`) with a `SessionTimeoutWarning` modal (`client/src/modules/auth/components/SessionTimeoutWarning.tsx`) that warns 1 minute before a 15-minute idle expiry and signs out via `supabase.auth.signOut()`.
- HR Staff first-login password change is already handled by the existing US-2.0 flow (`password_changed_at` → `PasswordChangeForm`), which applies to all roles including HR Staff.
- **Files changed:**
  - `server/src/shared/middleware/role.middleware.ts` (new)
  - `server/src/modules/auth/controllers/auth.controller.ts` (new `validateHrRole` method)
  - `server/src/modules/auth/routes/auth.routes.ts` (new `/validate-hr-role` route)
  - `client/src/app/App.tsx` (role-aware routing + session timeout wiring)
  - `client/src/modules/auth/api/auth.api.ts` (new)
  - `client/src/modules/auth/components/AccessDeniedView.tsx` (new)
  - `client/src/modules/auth/components/SessionTimeoutWarning.tsx` (new)
  - `client/src/modules/auth/hooks/useSessionTimeout.ts` (new)
- **Learnings:**
  - The existing `authenticate` middleware is identity-only; role enforcement was duplicated inline in `worker.controller.ts`. Centralising it in `requireRole(...)` gives HR endpoints one enforcement point without altering the auth middleware or Supabase Auth config.
  - `useRole()` resolves the role asynchronously via `useQuery`, so the session-timeout hook must not depend on `expired`/`showWarning` state inside its effect deps — the hook uses refs (`expiredRef`, `showWarningRef`, `onSignOutRef`) to avoid stale closures and re-arming listeners on every state change.
  - The `checkingPassword` TS6133 warning in `App.tsx` is pre-existing (US-2.0), not introduced here.
  - `npx graphify hook-rebuild` wrote a duplicate `server/.graphify/` directory; removed it manually since the canonical graph lives at repo-root `.graphify/` and is tracked in git.
  - No ESLint config exists in this repo — the project relies on TypeScript typecheck + production build as its quality gate.
---


## 2026-10-16 - US-3.1
- Implemented HR Staff Deployment Records CRUD end to end (backend + frontend).
- **Backend** (`server/`):
  - New `hr.controller.ts` with `list` / `get` / `reference` / `create` / `update` / `archive` / `updateRequirement` handlers; every mutation writes to the `logs` audit table via `writeAuditLog` with the acting HR user's `profile_id` (`req.hrProfileId`), old + new values, and request IP (`getRequestIp` helper added to `shared/utils/audit.ts`).
  - `worker.service.ts` gained `hrClient(accessToken)` (per-request Supabase client so RLS applies — the server's singleton client uses the anon key) and the methods `listDeploymentRecords`, `getDeploymentRecord`, `getDeploymentReference`, `createDeploymentRecord`, `updateDeploymentRecord`, `archiveDeploymentRecord`, `updateRequirementStatus`.
  - `worker.routes.ts` registers HR-only routes under `/api/employees` guarded by `requireRole(['HR Staff','HR Manager','Owner'])`; `requireRole` now also attaches `req.hrProfileId` (from `profiles.id`) for audit attribution.
  - Requirement-status updates capture **before** state too (controller fetches the record and snapshots the old requirement row before mutating) so the audit trail holds before/after pairs, matching the `update` handler pattern.
  - Fixed pre-existing `SUPBASE_URL` typo in `markNotificationRead`.
- **Frontend** (`client/`):
  - New `modules/employees/api/hr.api.ts` (Bearer-token fetch client) and `modules/employees/hooks/useHrRecords.ts` (React Query hooks with cache invalidation on mutations).
  - Replaced the static mock `modules/analytics/components/DeploymentRecords.tsx` with a real API-backed UI: searchable/filterable record list showing worker, client factory, employment status pill, compliance progress (verified/total + Done/Pending/Failed pill derived from requirement summary), contract end date; row menu with View / Edit / Archive (confirm dialog); `+ Add Record` opens a create/edit modal (employee no locked during edit) wired to `createHrRecord` / `updateHrRecord`; detail view shows personal info, deployment info, compliance checklist with inline status dropdowns (`updateHrRequirement`), and the audit log (actor + action + date) from the `logs` table.
  - Reference data (client companies) for the form dropdown comes from `GET /api/employees/reference`.
- **Files changed:**
  - `server/src/modules/employees/services/worker.service.ts` (new HR methods + hrClient)
  - `server/src/modules/employees/controllers/hr.controller.ts` (new)
  - `server/src/modules/employees/routes/worker.routes.ts` (HR routes)
  - `server/src/modules/employees/types/index.ts` (HR-facing interfaces)
  - `server/src/shared/middleware/role.middleware.ts` (attach hrProfileId)
  - `server/src/shared/middleware/auth.middleware.ts` (AuthenticatedRequest fields)
  - `server/src/shared/utils/audit.ts` (getRequestIp)
  - `client/src/modules/employees/api/hr.api.ts` (new)
  - `client/src/modules/employees/hooks/useHrRecords.ts` (new)
  - `client/src/modules/analytics/components/DeploymentRecords.tsx` (mock → real CRUD)
- **Learnings:**
  - Supabase JS `or()` filters cannot reference embedded/joined columns (`profiles.first_name.ilike.%x%` → parse error); use standalone `.ilike('profiles.first_name', '%x%')` filters instead, or restrict `or()` to own-table columns.
  - Live schema diverges from migrations: `profiles` has no `email` column and `file_assets` has no `bucket`/`storage_path` — queries must avoid those columns or they 400 at runtime.
  - Because the server uses the anon key, **all** HR mutations must run through the per-request user client (`hrClient(accessToken)`); RLS — not app code — is what enforces role boundaries, so a service-layer role re-check would be redundant.
  - Reviewer flagged service-layer RBAC duplication / `any` casts as critical; assessed and rejected both (RLS enforces roles; typed interfaces are applied when mapping rows) — matches the codebase's existing patterns.
  - Writing files with the Write tool: a path missing the space in "Capstone Research" silently creates a parallel directory tree outside the repo; `git status` (not build success) is what catches this.
  - `useRole()` lives at `client/src/employees/hooks/useRole.ts`; import via `@/employees/hooks/useRole`.
  - Quality gates: `tsc --noEmit` clean for all new/changed files (pre-existing errors remain in applicants/auth/marketing modules, unchanged from US-2.2), `vite build` succeeds, server `tsc --noEmit` exit 0, `npx graphify hook-rebuild` rebuilt cleanly at repo root (no stray `server/.graphify/` this time).
  - Reviewer follow-up flagged for the team (not blocking US-3.1 acceptance): contract-start/end logical validation (start before end) is not enforced server-side yet.
---

## 2026-10-16 - US-3.4
- Implemented HR Staff Review Online Application end to end (backend + frontend).
- **Backend** (`server/`):
  - `applicant.service.ts`: new HR-review methods — `listApplications` (queue with search by name/application_no + status filter, paginated), `getApplicationForReview` (full record: profile, personal info fetched separately, legal/education/employment, documents with signed preview URLs, stage history), `updateApplicationData` (correct profile name, personal_information, legal_information via upsert, education/employment rows synced insert/update/delete with id-hijack guard), `decideApplication` (approve/reject with remarks; closes the open 'Review' stage, appends outcome stage, inserts in-dashboard notification for the applicant). All run under the per-request user client (`hrClient(accessToken)`) so RLS enforces roles; every mutation writes to `logs` with before/after values, acting HR `profile_id`, and request IP.
  - `applicant.controller.ts`: `listForReview` / `getForReview` / `updateApplication` / `decideApplication` handlers with zod validation (`updateApplicationSchema`, `applicationDecisionSchema` — rejection requires a reason).
  - `applicant.routes.ts`: HR-only routes under `/api/applicants/review*` guarded by `requireRole(['HR Staff','HR Manager','Owner'])` (must be declared AFTER the '/me', '/upload' routes — the `review/:id` segment pattern would not actually conflict with them, but grouping keeps intent clear).
  - `shared/utils/zod.ts`: added review schemas reusing `personalInformationSchema`/`educationalBackgroundSchema`/`employmentHistorySchema` with optional row `id` for child sync.
- **Frontend** (`client/`):
  - New `modules/applicants/hooks/useApplicationReview.ts` (React Query hooks: queue, detail, update, decide mutations with cache invalidation).
  - New `modules/recruitment/components/ApplicationReview.tsx`: queue list (search + status pills filter), review detail view (personal/legal/education/employment sections via ReviewRow, submitted documents with signed-URL image previews + lightbox + "Open full preview"), Edit modal (name, personal incl. number_of_children, government IDs, add/remove education & employment rows), Approve/Reject buttons with confirm modal (reason textarea required for rejection), Validation History panel showing stage history.
  - `applicant.api.ts`: added review API functions + fixed the pre-existing missing type imports (`PersonalInformation` etc. — that file's 5 TS2304 errors are now gone from the baseline).
  - `App.tsx`: added `application-review` view routing; `Dashboard.tsx` sidebar now navigates to Application Review / Deployment Records via new optional `onNavigate` prop.
- **Files changed:**
  - `server/src/modules/applicants/services/applicant.service.ts`, `controllers/applicant.controller.ts`, `routes/applicant.routes.ts`, `types/index.ts`
  - `server/src/shared/utils/zod.ts`
  - `client/src/modules/applicants/api/applicant.api.ts`, `client/src/modules/applicants/hooks/useApplicationReview.ts` (new), `client/src/modules/recruitment/components/ApplicationReview.tsx` (new)
  - `client/src/app/App.tsx`, `client/src/modules/analytics/components/Dashboard.tsx`
- **Learnings:**
  - Verified against the LIVE Supabase REST API (not just migrations): `or()` filters cannot reference embedded/joined columns (`profiles.first_name.ilike` inside `or()` → PGRST100 parse error; use chained standalone `.or()`/`.ilike()` filters on own columns or separate `.ilike('profiles.col', ...)` calls); an `!left` embed needs a *direct* FK between the two tables — `applicants → personal_information` does not exist (personal_information is keyed by profile_id), so embed it from `profiles`, or query it separately. PostgREST nests to-many embeds as arrays inside a `.single()` parent row, so `.single()` on a parent with children is fine (reviewer flagged this incorrectly — verified).
  - `z.number().int().default(0)` in shared zod schemas: an omitted field silently parses as 0 and a blanket `.update(payload)` would then overwrite stored values — the correction form must send `number_of_children` explicitly (same caution for any defaulted column).
  - Reviewer findings applied: fetch personal_information separately (indirect relationship), record only corrected sections in audit `new_values` (untouched sections previously read as "cleared to null"), move modal seeding from render-body setState into `useEffect` keyed on `[open, detail]` (mirrors the initialized/initialRecord pattern in RecordFormModal).
  - **Live DB drift (flagged, NOT resolved silently):** the live Supabase project does NOT have migration 00002/00003 applied — `applicant_documents`, `applicant_legal_information`, `applicant_educational_background`, `applicant_employment_history`, and the `submit_application` RPC are all absent (PGRST205/PGRST202), and `file_assets` has no `bucket`/`storage_path` while `profiles` has no `password_changed_at`. US-3.4 targets the documented migration schema; review endpoints will 400/500 against the live DB until migrations are applied. Needs the team/user to run the migrations.
  - Also pre-existing: `npx graphify portable-check .graphify` fails with 106 absolute-path issues in `manifest.json` (present at HEAD before this task; the tool itself writes absolute paths). Per the graphify rule, committing .graphify artifacts requires repo-relative paths — flagging rather than touching it.
  - Quality gates: server `tsc --noEmit` exit 0; client `tsc --noEmit` — 0 errors in new/changed files (baseline errors unchanged: applicants/useApplicationForm resolver typing, unused-var warnings in auth/marketing/Card/AlertBanner/DocumentUpload; applicant.api.ts's 5 import errors were fixed as a side effect); `vite build` succeeds; `npx graphify hook-rebuild` rebuilt cleanly with no stray `server/.graphify/`.
  - No ESLint config exists in this repo — quality gate is TypeScript typecheck + production build (consistent with prior iterations).
  - `useRole()` lives at `client/src/employees/hooks/useRole.ts`; import via `@/employees/hooks/useRole`. No unit-test infra exists in the repo (no test runner configured), consistent with prior US entries.
---

## 2026-10-16 - US-3.5
- Implemented Trainee/Regular ID template generation end to end (backend + frontend).
- **Backend** (`server/`):
  - New `id-card.service.ts`: builds the auto-populated `IdCardData` payload from the validated deployment record (reuses US-3.1 `getDeploymentRecord` under the caller's token), resolves the card variant from `employment_status`, computes validity (Trainee = contract end; Regular = issue + 1 year), registers generation in `generated_documents`.
  - New `id-card.renderer.ts`: pdf-lib CR80 card PDF (front + back on A4) with distinct Trainee (teal) / Regular (navy) templates; wraps/truncates long values; embeds emergency contact, contract period, address, verification note on the back.
  - New `id-card.audit.ts`: writes `logs` row (module `document_generation`, action `Generate`, before/after-style `new_values` with worker + card details + IP) under the HR caller's Bearer token.
  - New `id-card.controller.ts` + routes `GET/POST /api/employees/:id/id-card` guarded by `requireRole(['HR Staff','HR Manager','Owner'])`; POST streams the PDF with Content-Disposition; GET returns the JSON preview payload.
  - **Route-mount fix:** `app.ts` now also mounts `workerRouter` at `/api/employees` — the client's `hr.api.ts` calls `/api/employees/*` but the router was only mounted at `/api/worker`, so every US-3.1 HR endpoint 404ed in a running system (employee routes carry an absolute `employees/...` prefix inside the router, so the second mount can't shadow `/dashboard`).
  - Card-type mismatch is rejected (409): HR cannot mint a Regular ID for a Trainee.
- **Frontend** (`client/`):
  - `hr.api.ts`: `fetchIdCardPreview` + `generateIdCardPdf` (binary response handling with JSON error unwrapping).
  - `useHrRecords.ts`: `useIdCardPreview` + `useGenerateIdCard` (invalidates the record-detail query on success so the audit panel shows the Generate event).
  - New `IdCardPreviewModal.tsx`: live front/back preview rendering the same `IdCardData` the server PDFs (preview == print), Trainee/Regular theming matching the status pills, Print + Download PDF buttons, popup-blocked fallback to download.
  - `DeploymentRecords.tsx` detail view: "Generate {status} ID" button in the Deployment panel opens the modal.
- **Governed change (DRAFTED, NOT APPLIED):** `server/supabase/pending-review/00004_generated_documents_rls.sql` — `generated_documents` has RLS enabled but zero policies (verified live: 42501 on any insert), so registry writes fail under any token until approved. Migration adds HR-role SELECT/INSERT/UPDATE/DELETE policies mirroring `deployment_all_hr`. Registry insert is coded best-effort (like the applicant module's notification insert) so issuance isn't blocked by the pending approval; audit-trail insert is fatal (it's the AC).
- **Validation:** `server/scripts/check-id-card-pdf.mjs` programmatically validates payload assembly (auto-populate, distinct variants, 409 on mismatch) and PDF output (magic bytes, page count, long-name truncation, all-null sparse data) — all pass. Server boots and `/api/employees/*` routes resolve (401 at auth boundary as expected without a real HR token). Payload column shapes verified against the live API (PGRST204 on bogus column, 42501 = shape valid + RLS gate).
- **Files changed:**
  - `server/src/modules/employees/services/id-card.service.ts` (new), `id-card.audit.ts` (new), `id-card.renderer.ts` (new)
  - `server/src/modules/employees/controllers/id-card.controller.ts` (new)
  - `server/src/modules/employees/routes/worker.routes.ts` (2 routes)
  - `server/src/modules/employees/types/index.ts` (IdCardData/IdCardType/GeneratedDocumentRow)
  - `server/src/app.ts` (dual mount)
  - `server/package.json` (pdf-lib)
  - `server/scripts/check-id-card-pdf.mjs` (new validation)
  - `server/supabase/pending-review/00004_generated_documents_rls.sql` (drafted governed change)
  - `client/src/modules/employees/api/hr.api.ts`, `client/src/modules/employees/hooks/useHrRecords.ts`
  - `client/src/modules/employees/components/IdCardPreviewModal.tsx` (new)
  - `client/src/modules/analytics/components/DeploymentRecords.tsx` (detail-view button + modal)
- **Learnings:**
  - `auth.role()` in Supabase Postgres is the JWT `role` claim, which is `'authenticated'` for every signed-in user (confirmed from Supabase's own signup response: `"aud":"authenticated","role":"authenticated"`). So `logs_insert_any`'s `WITH CHECK (auth.role() = 'authenticated')` DOES admit HR users with a Bearer token — a reviewer claim that audit inserts would fail RLS was backwards. What actually fails is the pre-existing `writeAuditLog` helper: it uses the anon-key singleton client with no Authorization header, so `auth.role()` = `'anon'` and those inserts are rejected. Generation events deliberately use a per-request token client instead. (Pre-existing helper bug flagged, not silently changed.)
  - `app.ts` mounts `workerRouter` at `/api/worker` only, but `hr.api.ts` calls `/api/employees/*` — US-3.1's CRUD UI has been hitting 404s against a running server. Fixed by double-mounting; the router's internal absolute `employees/...` prefixes make the two mounts non-overlapping. US-3.4's `applicantRouter` mount matches its client paths, which is why only employees were affected.
  - Express matches by pattern, not purely registration order: `/employees/:id/id-card` (3 segments) registered after `/employees/:id` (2 segments) still resolves correctly — but literal routes like `/employees/reference` must precede `/employees/:id` (they do).
  - `generated_documents` (00001) has RLS enabled with NO policies anywhere — inserts fail 42501 under ANY token. Migration drafted in `server/supabase/pending-review/` per the governed-change workflow (schema migrations = draft, don't apply).
  - The Write-tool path trap from US-3.1 is real: paths missing the space in "Capstone Research" silently fork the tree — checked `git status` before/after to confirm all files landed in the repo.
  - `tsx --env-file=.env` runs TS scripts that import the Supabase config without a real server boot; validation scripts must live under `src/` temporarily for relative imports (or use absolute specifiers) — the check script writes itself in, runs, and cleans up.
  - Quality gates: server `tsc --noEmit` exit 0; client `tsc --noEmit` 10 errors all pre-existing baseline (App.tsx checkingPassword, Card/LoginForm/LandingPage unused vars, useApplicationForm resolver typing, DocumentUpload File|{name} union, AlertBanner ReactNode); `vite build` succeeds; `npx graphify hook-rebuild` rebuilt cleanly with no stray `server/.graphify/`.
  - Reviewer findings triaged: (1) missing `generated_documents` RLS — confirmed, handled via drafted migration per governance; (2) audit RLS failure — REJECTED after verification (see auth.role() above); (3) unused `blood_type` field — fixed (removed); (4) date-format hardening — fixed (addYears throws 400 on invalid dates).
---

## 2026-10-16 - US-3.9
- Implemented Master List Management end to end (backend + frontend): centralized Employee and Client/Factory master lists with server-side sorting, search, filtering, and CSV export.
- **Backend** (`server/`):
  - `worker.service.ts`: new `listEmployeeMaster` (every employee incl. never-deployed and archived/Inactive profiles, latest deployment via `deployment!left` embed ordered by `foreignTable: 'deployment'` created_at desc, sort allow-list mapped to PostgREST targets incl. deep `deployment.client_companies` path, two-phase search: `profiles` own-column `or()` → `profile_id.in.(...)` folded into the employees `or()`); new `listClientMaster` (all client companies + active/total worker rollups from the `deployment` embed; count-based sorts full-fetch the small reference table then JS-sort before paging). `listDeploymentRecords` (US-3.1) updated: `deployment!left` so undeployed employees appear, profile `status` column added to the mapping, deterministic embed ordering.
  - `hr.controller.ts`: `employeeMasterList` / `clientMasterList` handlers; sort columns validated against allow-lists; `parseDirection` 400s on anything but asc/desc/absent.
  - `worker.routes.ts`: `GET /api/employees/master/employees` + `GET /api/employees/master/companies` (literal segments registered before `/employees/:id`), guarded by `requireRole(hrRoles)`.
  - `sanitizeOrFilterValue()` helper strips `,()`/`\` from search terms before `.or()` interpolation (PostgREST filter-injection hardening, reviewer MUST-FIX; applied to the pre-existing US-3.1 search too).
  - types: `HrEmployeeMasterRow`, `HrClientMasterRow`, sort-column unions, `HrMasterListResult<T>`; `HrProfileSummary.status?` added.
- **Frontend** (`client/`):
  - `MasterList.tsx` (new): two tabs (Employees / Clients-Factories), click-through sort headers (asc → desc) hitting the server, debounced search, profile-status + factory filters with Reset, empty states distinguishing "no data" from "no matches", footer counts, Export CSV button.
  - `shared/utils/exportCsv.ts` (new): RFC 4180 escaping + UTF-8 BOM (Excel/Windows) + CRLF + CSV formula-injection guard (leading `= + - @` tab get a `'` text prefix — reviewer MUST-FIX).
  - `hr.api.ts`: `fetchEmployeeMaster` / `fetchClientMaster` + row/sort types; `HrProfileSummary` gained `status?`. `useHrRecords.ts`: `useEmployeeMaster` / `useClientMaster` React Query hooks.
  - Nav: 'Master Lists' entry added to the sidebars of `Dashboard.tsx`, `DeploymentRecords.tsx`, `ApplicationReview.tsx`; `App.tsx` gained the `master-lists` view + a shared `pageToView()` mapping replacing the per-page ternaries.
  - **Repaired US-3.6 leftovers** (compile-breaking, from the interrupted 14-57 iteration): `hr.api.ts` `generateIdCardPdf` had a half-pasted duplicate body (TS2451 cannot redeclare token/res) — deduplicated; `CoePreviewModal.tsx` referenced an undefined `format` import and rendered `Error` as ReactNode — rewritten to match `IdCardPreviewModal`'s Modal/AlertBanner house style with a paper preview mirroring the server's A4 layout.
- **Files changed:** server services/controller/routes/types (above), client hr.api.ts / useHrRecords.ts / MasterList.tsx (new) / exportCsv.ts (new) / CoePreviewModal.tsx (rewrite) / App.tsx / Dashboard.tsx / DeploymentRecords.tsx / ApplicationReview.tsx; `server/scripts/check-master-list.mjs` (new validation).
- **Learnings:**
  - **`or()` cannot reference embedded columns on the live API at all** — not just the documented `profiles.first_name.ilike` inside a mixed or(); even a single embedded ref in an or() fails PGRST100. This means US-3.1's `listDeploymentRecords` search (mixed own+embedded or()) 400s at runtime whenever search is used — pre-existing latent bug, NOT silently fixed (its filter is now injection-sanitized, but the or()-with-embedded-columns shape is untouched; needs the same two-phase treatment in a follow-up).
  - Dotted-path `order()` (`.order('profiles.last_name')`) fails PGRST100; the `foreignTable` variant is required. Deep paths work: `foreignTable: 'deployment.client_companies'` parses (embed alias must not be used in the path).
  - PostgREST filter injection: `,` `(` `)` `\` in a search term can terminate/restructure an `.or()` expression. `sanitizeOrFilterValue()` strips them (they carry no meaning in name searches). Chained `.ilike()` is NOT an alternative to `or()` — it has AND semantics.
  - CSV formula injection: exported master lists are opened in Excel on HR workstations; leading `= + - @` in user-entered PII (names, company names) execute as formulas — prefix `'` before RFC 4180 quoting.
  - Route order: new literal routes `/employees/master/*` registered before `/employees/:id`; verified 401-at-auth-boundary (not 404) with a live server boot.
  - Live-token testing was not possible (probe signup hit Supabase email rate limits; no seeded HR credentials) — same constraint US-3.5 hit; validation relied on live-schema shape checks (empty tables still validate select/order/filter/embed shapes; bogus columns return PGRST errors) + unit-verified mapping logic.
  - Reviewer findings ALL applied this time (2 MUST-FIX: filter injection, CSV formula injection; 3 SHOULD-FIX: client HrProfileSummary.status, whole-dataset count sort, parseDirection 400; 2 NOTEs fixed: dead operand, tab-switch search reset). 1 NOTE left as-is: COE `date_hired` always falls back to contract_start because `getDeploymentRecord` never maps `hired_at` into the detail payload — pre-existing US-3.6 issue, flagged for the team, out of US-3.9 scope.
  - Quality gates: server `tsc --noEmit` exit 0; client `tsc --noEmit` 0 errors in changed files (10 pre-existing baseline unchanged); `vite build` succeeds; `server/scripts/check-master-list.mjs` passes (mapping logic, live query shapes, sort allow-list, CSV escaping incl. formula guard); `npx graphify hook-rebuild` clean, no stray `server/.graphify/`.
---

## 2026-10-16 - US-3.11
- Implemented Data Integrity & Record Immutability end to end (backend enforcement + audit hardening + read-only audit UI).
- **Live-verified defects found and fixed** (probe scripts against the real Supabase project before writing code):
  - AC2 was silently broken: every `writeAuditLog` call used the anon-key singleton client, and `logs_insert_any` RLS requires `auth.role() = 'authenticated'` — anon inserts fail 42501, so ALL Create/Update audit rows from HR mutations were being discarded by the helper's catch-all. 
  - AC3 was silently broken: the audit-trail filter in `getDeploymentRecord` used `or(and(new_values->'employee_id',eq.<uuid>),and(old_values->'employee_id',eq.<uuid>))` which fails PGRST100 (live-verified: "failed to parse logic tree"); the error was swallowed into an empty array, so the Audit Log panel had never shown a row.
- **Backend** (`server/`):
  - `shared/utils/audit.ts`: `writeAuditLog` accepts an optional `accessToken`; when supplied the insert runs under a per-request Bearer-token client (RLS applies as the acting user — mirrors `id-card.audit.ts` from US-3.5) and failure is FATAL (a mutation that cannot be attributed must not succeed — the audit trail IS the AC). The no-token overload keeps best-effort semantics for CLI/system contexts.
  - `hr.controller.ts`: all 3 audit writes (Create / Update / Update-requirement) pass `accessToken: req.accessToken`.
  - `applicant.service.ts`: all 3 audit writes (update / decide / submit) pass the caller's token — US-3.4's review decisions were equally unattributed.
  - `worker.service.ts` `createDeploymentRecord`: the failed-deployment rollback NO LONGER hard-deletes the just-created employee row (the last `.delete()` on worker tables); it marks the profile `Inactive` so the failed attempt leaves a traceable record.
  - `worker.service.ts` `updateDeploymentRecord`: the deployment update is now scoped to the LATEST row (`order created_at desc, limit 1` → `.eq('id', ...)`) instead of `.eq('employee_id', employeeId)` which rewrote every historical assignment and destroyed the before/after trail (AC2 soft-update versioning).
  - `worker.service.ts` `getDeploymentRecord`: audit filter replaced with the live-verified `or(new_values->>employee_id.eq.<uuid>,old_values->>employee_id.eq.<uuid>)` form; log-query errors now throw (`Failed to load audit trail: …`) instead of silently reading as "no history".
  - `worker.service.ts` `archiveDeploymentRecord`: audit write now passes the token (was going through the failing anon path).
- **Governed change (DRAFTED, NOT APPLIED):** `server/supabase/pending-review/00005_no_hard_delete_records.sql` — 00001 grants `employees_all_hr` / `deployment_all_hr` / `emp_req_all_hr` as `FOR ALL` which INCLUDES DELETE, so any HR token could hard-delete a worker row (children cascade). Draft replaces the three policies with SELECT+INSERT+UPDATE scoped to the same three HR roles (no DELETE policy → denied by default under RLS). The archive flow is UPDATE-only and unaffected. Rollback documented in the header. Application-layer deletes are already gone; this hardens the DB boundary the project actually trusts ("RLS, not app code").
- **Frontend** (`client/`):
  - `DeploymentRecords.tsx` detail view: new `AuditEntry` component renders each audit row as actor + action + module + a before→after diff (`old_values`/`new_values` JSONB keys; unchanged keys filtered out; objects stringified; null/empty rendered as —), showing 10 entries (was 5) with an explicit "Read-only history" note and an empty state; archive confirm dialog now states the record is NOT deleted and stays in audit history (AC1 UX honesty).
- **Validation:** `server/scripts/check-data-integrity.mjs` (new, house style of check-master-list.mjs) — source scan (no `.delete()` on worker tables in employees module; create rollback soft-marks Inactive; update scoped to one row id; audit filter uses the `->>` form), audit-attribution scan (6/6 writeAuditLog call sites pass a token; token path is fatal), and LIVE API checks (the corrected or(->>) filter parses against the real PostgREST; anon logs insert rejected 42501). ALL PASS. Server boots; `/api/employees` resolves at the 401 auth boundary.
- **Files changed:**
  - `server/src/shared/utils/audit.ts` (token path + fatal failure)
  - `server/src/modules/employees/controllers/hr.controller.ts` (3 audit calls)
  - `server/src/modules/employees/services/worker.service.ts` (rollback, update scoping, audit filter + error surfacing, archive token)
  - `server/src/modules/applicants/services/applicant.service.ts` (3 audit calls)
  - `client/src/modules/analytics/components/DeploymentRecords.tsx` (AuditEntry + read-only panel + archive copy)
  - `server/scripts/check-data-integrity.mjs` (new)
  - `server/supabase/pending-review/00005_no_hard_delete_records.sql` (drafted governed change)
- **Learnings:**
  - **JSONB filters in PostgREST or():** the nested `and(new_values->'employee_id',eq.x)` form is a parse error — or() clauses must be `path->>key.op.value` flat expressions (unquoted key works; quoted key `->>'employee_id'` also parses). Verified live in both directions.
  - **Silent catch-alls hide systemic failures:** `writeAuditLog`'s try/catch + the audit-read `if (!logsError)` guard meant TWO core audit features (write + read) were dead in production while every quality gate stayed green. When an error path is "swallow and continue", probe it — 42501 vs success is the difference between an audit trail and the appearance of one.
  - **`FOR ALL` RLS policies grant DELETE:** 00001's `*_all_hr` policies look read/write-focused but include DELETE, and child tables cascade. Soft-delete systems must express grants as SELECT/INSERT/UPDATE only (no DELETE policy = denied under RLS by default).
  - **Supabase-js nested inserts:** PostgREST rejects nested write payloads on `employees` (PGRST204 on the embed key even with a `columns=` hint; OpenAPI introspection requires service_role) — multi-table writes stay sequential, which is exactly why the create-flow rollback existed; soft-marking Inactive instead of deleting makes the non-atomicity survivable without a governed RPC migration.
  - Reviewer subagents may leave stray scratch scripts at the repo root (`check_us311.mjs` appeared during review) — check `git status` after every agent run and remove non-canonical artifacts before completion (the canonical validator lives in `server/scripts/`).
  - The Write-tool path trap remains: `mkdir -p server/scripts-tmp` from a `cd`'d server dir forked `server/server/` silently — `git status` caught it; cleaned immediately.
  - Quality gates: server `tsc --noEmit` exit 0; client `tsc --noEmit` 0 errors in changed files (10 pre-existing baseline unchanged); `vite build` succeeds; `check-data-integrity.mjs` all-pass; prior stories' `check-master-list.mjs` + `check-id-card-pdf.mjs` still pass; `npx graphify hook-rebuild` clean, no stray `server/.graphify/`.
  - Reviewer verdict: **Approved with notes** — all three ACs verified as genuinely met; RBAC/RLS compliance confirmed; no correctness or security regressions found.
  - No commits created (engine commits automatically).
---

## 2026-10-16 - US-4.0
- Implemented HR Manager & Admin Login: server-side privilege validation gating the management views + login-session auditing.
- **Gap found (US-3.0 leftovers):** the `validate-hr-role` endpoint and the client `validateHrRole()` API function existed, but NOTHING ever called the endpoint — the admin portal trusted the client-only `useRole()` lookup, and no login session was ever audited. US-4.0 wired both.
- **Backend** (`server/`):
  - `auth.controller.ts` `validateHrRole`: when the Bearer-authenticated user holds an HR operational role (`HR Staff`/`HR Manager`/`Owner`), writes a `Login` audit row — `writeAuditLog({profileId: userId, module: 'auth', action: 'Login', newValues: {role, user_id}, ipAddress, accessToken: req.accessToken})` — satisfying "Audit login sessions". The write is `.catch()`-tolerated (non-fatal): the credential check already succeeded inside Supabase Auth before this endpoint runs, so a failed audit row must not roll back a committed session (deliberate contrast with US-3.11's fatal-on-failure policy, which applies to record mutations).
  - Credential verification itself stays with Supabase Auth (`signInWithPassword` client-side); the Express server never receives password material (asserted in the check script).
- **Frontend** (`client/`):
  - `App.tsx`: new `hrRoleValidated` state (null = pending / true / false) + `validateAdminPrivileges()` calling `validateHrRole()`; the gate sits ABOVE the `deployment-records` / `application-review` / `master-lists` renders so no management view can bypass it — pending shows "Validating admin privileges...", a server rejection falls through to `AccessDeniedView`. Validation runs once per login: an effect guarded by `auditedUserRef` keyed on `session.user.id` so Supabase's hourly token refreshes do not re-audit the same login; logout resets the ref, so a different user logging in re-validates.
  - Removed the dead `checkingPassword` state (pre-existing US-2.0 TS6133) — client baseline is now 9 errors.
- **Files changed:**
  - `server/src/modules/auth/controllers/auth.controller.ts` (Login audit write in validateHrRole)
  - `client/src/app/App.tsx` (privilege gate, once-per-login validation, dead state removal)
  - `server/scripts/check-admin-login.mjs` (new validation script)
- **Validation:** `server/scripts/check-admin-login.mjs` (house style of check-data-integrity.mjs) — source scans (Supabase-owned credentials, no password material to Express; validate-hr-role behind `authenticate`; role read from `profiles.roles(name)` not client input; audit write carries token + profileId + non-blocking `.catch`; client gate covers pending AND rejected states) + LIVE API probes (`logs.action='Login'` filter parses; anon Login insert RLS-rejected 42501 proving the token path is what lands the row; `profiles.roles(name)` lookup shape valid). ALL PASS. Server booted live: `/api/auth/validate-hr-role` returns 401 without a token and 401 with an invalid token — the route is mounted and guarded at the auth boundary.
- **Learnings:**
  - **A client-only role check is an unlocked door:** US-3.0 built the validation endpoint but never wired the client to call it — `useRole()` reads `profiles` via the anon-key Supabase client, which is advisory data, not enforcement. When an acceptance criterion says "validate before unlocking", the wiring (not just the endpoint) is the deliverable.
  - **Audit-write fatality is contextual:** US-3.11 made token-path audit writes FATAL because an unattributable *mutation* must not succeed. A login-session audit is a read-path event — the session is already committed by Supabase Auth before the Express endpoint runs — so the write is `.catch()`-tolerated. Same helper, opposite failure policy, justified in a comment at the call site.
  - **Session-object identity ≠ login identity:** `useSession`'s `session` reference changes on every Supabase token refresh (~hourly); keying a validation effect on `[session]` alone would write a duplicate `Login` audit row every hour. Key on `session.user.id` + a ref, and reset the ref when the session/user disappears.
  - **Render-order gating:** placing the privilege gate after the sub-view `return`s (deployment-records etc.) leaves those views unguarded — the gate must sit above every management-view render in the component tree.
  - Live-token login could not be probed end-to-end (no seeded HR credentials; signup hits Supabase email rate limits, consistent with US-3.5/US-3.9) — validation relied on live-schema shape probes + auth-boundary boot checks, same constraint as prior stories.
  - Reviewer verdict: **Approved with notes** (0 MUST-FIX). 1 SHOULD-FIX flagged as a follow-up, NOT silently resolved: `hrRoleValidated` stays true for the life of the login even if the role is revoked mid-session (defense-in-depth only — server `requireRole` + RLS still block every data path); fix would be periodic re-validation or hooking the session-refresh event.
  - `check2.mjs` / `client/check2.mjs` / `client/check3.mjs` at the repo root are TRACKED files from US-1.1, not reviewer scratch — do not delete them when cleaning stray artifacts.
  - Quality gates: server `tsc --noEmit` exit 0; client `tsc --noEmit` 9 errors, all pre-existing baseline in unrelated files (0 in App.tsx after the dead-state fix); `vite build` succeeds; `check-admin-login.mjs` + `check-data-integrity.mjs` + `check-master-list.mjs` + `check-id-card-pdf.mjs` all pass; `npx graphify hook-rebuild` rebuilt cleanly (pre-existing portable-check absolute-path issues remain, flagged since US-3.4).
  - No commits created (engine commits automatically).
---
