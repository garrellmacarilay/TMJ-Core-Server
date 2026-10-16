# Graph Report - .  (2026-10-16)

## Corpus Check
- Corpus is ~48,089 words - fits in a single context window. You may not need a graph.

## Summary
- 415 nodes · 711 edges · 22 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 270 · MODIFIES: 119 · imports: 82 · imports_from: 67 · ON_BRANCH: 39 · PARENT_OF: 38 · references: 32 · calls: 20 · method: 18 · reads_from: 13 · triggers: 6 · re_exports: 5 · inherits: 2


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 103 · Candidates: 252
- Excluded: 4 untracked · 9295 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `496ca17`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `supabase` - 18 edges
2. `public.profiles` - 14 edges
3. `public.submit_application()` - 12 edges
4. `cn()` - 11 edges
5. `WorkerService` - 11 edges
6. `public.employees` - 10 edges
7. `public.applicant_documents` - 6 edges
8. `public.applicants` - 6 edges
9. `useTheme()` - 5 edges
10. `ApplicantService` - 5 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 7 → community 3_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 7 → community 5_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 4 → community 3_
- `4700607 story: US-2.0 Deployed Worker Login Credentials` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 1 → community 3_
- `b780fd2 story: US-1.0 Applicant Signup & Authentication` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 5 → community 3_

## Communities

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (54): ApplicantProfile, authHeaders(), fetchMyProfile(), getAccessToken(), submitApplication(), SubmitApplicationRequest, SubmitApplicationResponse, uploadFile() (+46 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (35): HrRoleValidation, authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), getAccessToken(), markNotificationRead(), HR_ROLES, View (+27 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (20): AlertBannerProps, styles, ComplianceStatus, DeploymentRecord, DeploymentRecordsProps, navigation, paginationIcons, RecordFormModalProps (+12 more)

### Community 3 - "Community 3"
Cohesion: 0.08
Nodes (33): main, 05fb842 feat(supabase): migrate Supabase client configuration to TypeScript, 0e1cb93 docs(supabase): add initial schema migration file, 0f45676 feat(config): configure @tailwindcss/vite plugin and import Tailwind in global stylesheet, 0fe538b feat(supabase): integrate Supabase into server and client with connection status, 17e7f05 feat(auth): implement AuthController for status endpoint req/res parsing, 1d611e3 chore(assets): add landing page hero image asset, 224764e feat(auth): implement responsive split-screen login page with Supabase integration (+25 more)

### Community 4 - "Community 4"
Cohesion: 0.09
Nodes (23): Providers(), ProvidersProps, queryClient, router, 06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables, 5744cc5 feat(landing): style landing page layout and assets to match Figma spec, 6ffaf9c feat(app): add bootstrap components, query client, and route definitions in TypeScript, 78c0cb3 feat(frontend): set up TypeScript entry point and Vite environment types (+15 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 6 - "Community 6"
Cohesion: 0.16
Nodes (24): auth.users, on_auth_user_created, public.applicant_stage_history, public.applicants, public.categories, public.client_companies, public.deployment, public.educational_background (+16 more)

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (10): sb, sb, sb, sb, sb, sb, sb, sb (+2 more)

### Community 8 - "Community 8"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicant_educational_background, public.applicant_employment_history, public.applicant_legal_information, public.applicant_stage_history, public.applicants, public.file_assets, public.logs (+10 more)

### Community 9 - "Community 9"
Cohesion: 0.31
Nodes (1): WorkerService

### Community 10 - "Community 10"
Cohesion: 0.24
Nodes (6): ApplicantController, applicantRouter, controller, sendError(), sendSuccess(), submitApplicationSchema

### Community 11 - "Community 11"
Cohesion: 0.33
Nodes (6): validateApplication(), validatePagibigNumber(), validatePhilhealthNumber(), validateSssNumber(), validateTinNumber(), ValidationError

### Community 12 - "Community 12"
Cohesion: 0.22
Nodes (8): categorySchema, documentSchema, educationalBackgroundSchema, educationLevelSchema, employmentHistorySchema, legalInformationSchema, personalInformationSchema, SubmitApplicationInput

### Community 13 - "Community 13"
Cohesion: 0.32
Nodes (4): WorkerDashboardViewProps, useMarkNotificationRead(), useWorkerDashboard(), WORKER_DASHBOARD_QUERY_KEY

### Community 14 - "Community 14"
Cohesion: 0.40
Nodes (4): http, https, MODEL_MAPPINGS, server

### Community 15 - "Community 15"
Cohesion: 0.40
Nodes (4): controller, hrController, hrRoles, workerRouter

### Community 16 - "Community 16"
Cohesion: 0.50
Nodes (1): ApplicantService

### Community 17 - "Community 17"
Cohesion: 0.50
Nodes (2): AuditAction, logAudit()

### Community 18 - "Community 18"
Cohesion: 0.50
Nodes (1): AuthService

### Community 19 - "Community 19"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 20 - "Community 20"
Cohesion: 0.67
Nodes (2): sb, tables

### Community 21 - "Community 21"
Cohesion: 0.67
Nodes (2): resolver, schema

## Knowledge Gaps
- **127 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+122 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 9`** (1 nodes): `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 16`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 17`** (2 nodes): `AuditAction`, `logAudit()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 18`** (1 nodes): `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 19`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 20`** (2 nodes): `sb`, `tables`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 21`** (2 nodes): `resolver`, `schema`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `WorkerService` connect `Community 9` to `Community 0`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Why does `supabase` connect `Community 1` to `Community 0`, `Community 4`, `Community 17`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 16` to `Community 1`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _127 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.053185271770894216 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05786090005844535 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.05574912891986063 - nodes in this community are weakly interconnected._