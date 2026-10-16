# Graph Report - .  (2026-10-16)

## Corpus Check
- Corpus is ~39,660 words - fits in a single context window. You may not need a graph.

## Summary
- 367 nodes · 619 edges · 27 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 238 · MODIFIES: 109 · imports: 66 · imports_from: 54 · ON_BRANCH: 37 · PARENT_OF: 36 · references: 32 · calls: 13 · reads_from: 13 · method: 10 · triggers: 6 · re_exports: 5


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 97 · Candidates: 209
- Excluded: 4 untracked · 9293 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `894d9af`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `supabase` - 14 edges
2. `public.profiles` - 14 edges
3. `public.submit_application()` - 12 edges
4. `cn()` - 11 edges
5. `public.employees` - 10 edges
6. `public.applicant_documents` - 6 edges
7. `public.applicants` - 6 edges
8. `useTheme()` - 5 edges
9. `ApplicantService` - 5 edges
10. `validateApplication()` - 5 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 7 → community 1_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 7 → community 3_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 2 → community 1_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --PARENT_OF--> `6ded36d feat(dashboard): add post-login analytics workspace`  [EXTRACTED]
  git → git  _Bridges community 2 → community 12_
- `4700607 story: US-2.0 Deployed Worker Login Credentials` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 0 → community 1_

## Communities

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (20): View, 4700607 story: US-2.0 Deployed Worker Login Credentials, supabase, supabaseAnonKey, supabaseUrl, AuthController, useRole(), useSession() (+12 more)

### Community 1 - "Community 1"
Cohesion: 0.10
Nodes (29): main, 05fb842 feat(supabase): migrate Supabase client configuration to TypeScript, 0e1cb93 docs(supabase): add initial schema migration file, 0f45676 feat(config): configure @tailwindcss/vite plugin and import Tailwind in global stylesheet, 0fe538b feat(supabase): integrate Supabase into server and client with connection status, 17e7f05 feat(auth): implement AuthController for status endpoint req/res parsing, 1d611e3 chore(assets): add landing page hero image asset, 224764e feat(auth): implement responsive split-screen login page with Supabase integration (+21 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (19): Providers(), ProvidersProps, queryClient, router, 06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables, 5744cc5 feat(landing): style landing page layout and assets to match Figma spec, 7c5d44e feat(style): convert client styles to tailwind css with dynamic themes, c66129e feat(marketing): create responsive landing page (+11 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 4 - "Community 4"
Cohesion: 0.16
Nodes (24): auth.users, on_auth_user_created, public.applicant_stage_history, public.applicants, public.categories, public.client_companies, public.deployment, public.educational_background (+16 more)

### Community 5 - "Community 5"
Cohesion: 0.12
Nodes (15): ApplicantController, WorkerController, applicantRouter, controller, sendError(), sendSuccess(), categorySchema, documentSchema (+7 more)

### Community 6 - "Community 6"
Cohesion: 0.13
Nodes (19): Applicant, ApplicantEducationalBackground, ApplicantEmploymentHistory, ApplicantFullRecord, ApplicantLegalInformation, ApplicantStageHistory, ApplicationSubmissionResult, Deployment (+11 more)

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (10): sb, sb, sb, sb, sb, sb, sb, sb (+2 more)

### Community 8 - "Community 8"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicant_educational_background, public.applicant_employment_history, public.applicant_legal_information, public.applicant_stage_history, public.applicants, public.file_assets, public.logs (+10 more)

### Community 9 - "Community 9"
Cohesion: 0.14
Nodes (12): documentEntrySchema, educationEntrySchema, employmentEntrySchema, initialEducation, initialEmployment, initialLegalInfo, initialPersonalInfo, legalInfoSchema (+4 more)

### Community 10 - "Community 10"
Cohesion: 0.21
Nodes (12): ApplicantProfile, authHeaders(), fetchMyProfile(), getAccessToken(), submitApplication(), SubmitApplicationRequest, SubmitApplicationResponse, uploadFile() (+4 more)

### Community 11 - "Community 11"
Cohesion: 0.21
Nodes (5): AlertBannerProps, styles, DocumentUploadProps, ErrorTextProps, cn()

### Community 12 - "Community 12"
Cohesion: 0.22
Nodes (8): 6ded36d feat(dashboard): add post-login analytics workspace, d797ad6 bd init: initialize beads issue tracking, dfb16b8 feat(dashboard): align layout with reference design, DashboardProps, distribution, history, navigation, renewals

### Community 13 - "Community 13"
Cohesion: 0.20
Nodes (7): ComplianceStatus, DeploymentRecord, DeploymentRecordsProps, navigation, paginationIcons, records, RecordStatus

### Community 14 - "Community 14"
Cohesion: 0.22
Nodes (5): 894d9af story: US-2.1 View Worker Information & Deployment Records, WORKER_DASHBOARD_QUERY_KEY, controller, workerRouter, WorkerDashboardData

### Community 15 - "Community 15"
Cohesion: 0.33
Nodes (6): validateApplication(), validatePagibigNumber(), validatePhilhealthNumber(), validateSssNumber(), validateTinNumber(), ValidationError

### Community 16 - "Community 16"
Cohesion: 0.53
Nodes (5): authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), getAccessToken(), markNotificationRead()

### Community 17 - "Community 17"
Cohesion: 0.33
Nodes (2): ModalProps, SuccessModalProps

### Community 18 - "Community 18"
Cohesion: 0.40
Nodes (4): http, https, MODEL_MAPPINGS, server

### Community 19 - "Community 19"
Cohesion: 0.40
Nodes (2): ReviewRowProps, ReviewSectionProps

### Community 20 - "Community 20"
Cohesion: 0.50
Nodes (1): ApplicantService

### Community 21 - "Community 21"
Cohesion: 0.50
Nodes (2): Step, StepperProps

### Community 22 - "Community 22"
Cohesion: 0.67
Nodes (2): AuditAction, logAudit()

### Community 23 - "Community 23"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 24 - "Community 24"
Cohesion: 0.67
Nodes (2): sb, tables

### Community 25 - "Community 25"
Cohesion: 0.67
Nodes (2): resolver, schema

### Community 26 - "Community 26"
Cohesion: 0.67
Nodes (1): WorkerService

## Knowledge Gaps
- **114 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+109 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 17`** (2 nodes): `ModalProps`, `SuccessModalProps`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 19`** (2 nodes): `ReviewRowProps`, `ReviewSectionProps`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 20`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 21`** (2 nodes): `Step`, `StepperProps`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 22`** (2 nodes): `AuditAction`, `logAudit()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 23`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 24`** (2 nodes): `sb`, `tables`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 25`** (2 nodes): `resolver`, `schema`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 26`** (1 nodes): `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `Community 0` to `Community 10`, `Community 16`, `Community 2`, `Community 5`, `Community 22`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 20` to `Community 0`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _114 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.08412698412698413 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.10158730158730159 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09659090909090909 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._