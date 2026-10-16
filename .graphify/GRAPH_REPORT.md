# Graph Report - .  (2026-10-16)

## Corpus Check
- 115 files · ~68,209 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 592 nodes · 1029 edges · 43 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 421 · MODIFIES: 152 · imports: 126 · imports_from: 89 · calls: 68 · ON_BRANCH: 42 · PARENT_OF: 41 · references: 32 · method: 29 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 115 · Candidates: 301
- Excluded: 12 untracked · 10937 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `2af086d`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `supabase` - 19 edges
2. `public.profiles` - 14 edges
3. `authHeaders()` - 13 edges
4. `WorkerService` - 13 edges
5. `cn()` - 12 edges
6. `public.submit_application()` - 12 edges
7. `ApplicantService` - 11 edges
8. `public.employees` - 10 edges
9. `authHeaders()` - 8 edges
10. `public.applicant_documents` - 6 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 8 → community 16_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 8 → community 4_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 27 → community 16_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --PARENT_OF--> `6ded36d feat(dashboard): add post-login analytics workspace`  [EXTRACTED]
  git → git  _Bridges community 27 → community 24_
- `0f45676 feat(config): configure @tailwindcss/vite plugin and import Tailwind in global stylesheet` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 32 → community 16_

## Communities

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (31): ComplianceStatus, DeploymentRecord, DeploymentRecordsProps, navigation, paginationIcons, RecordFormModalProps, records, RecordStatus (+23 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (33): Applicant, ApplicantDocument, ApplicantDocumentWithPreview, ApplicantEducationalBackground, ApplicantEmploymentHistory, ApplicantFullRecord, ApplicantLegalInformation, ApplicantStageHistory (+25 more)

### Community 2 - "Community 2"
Cohesion: 0.09
Nodes (33): archiveHrRecord(), AuditLogRow, authHeaders(), buildMasterQuery(), ClientMasterRow, ClientSortColumn, CoeData, createHrRecord() (+25 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (25): ApplicantController, ID_CARD_TYPES, IdCardController, applicantRouter, controller, hrRoles, getRequestIp(), sendError() (+17 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 5 - "Community 5"
Cohesion: 0.16
Nodes (24): auth.users, on_auth_user_created, public.applicant_stage_history, public.applicants, public.categories, public.client_companies, public.deployment, public.educational_background (+16 more)

### Community 6 - "Community 6"
Cohesion: 0.13
Nodes (21): ApplicantProfile, ApplicationCorrectionPayload, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, authHeaders(), decideApplication(), EDUCATION_LEVELS (+13 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (15): ApplicationReviewProps, DocumentPreviewCard(), EditApplicationModalProps, formatBytes(), isImage(), STATUS_STYLES, StatusFilter, ViewState (+7 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (10): sb, sb, sb, sb, sb, sb, sb, 036206e story: US-1.1 Applicant Records and Document Submission (+2 more)

### Community 9 - "Community 9"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicant_educational_background, public.applicant_employment_history, public.applicant_legal_information, public.applicant_stage_history, public.applicants, public.file_assets, public.logs (+10 more)

### Community 10 - "Community 10"
Cohesion: 0.11
Nodes (16): documentEntrySchema, educationEntrySchema, employmentEntrySchema, initialEducation, initialEmployment, initialLegalInfo, initialPersonalInfo, legalInfoSchema (+8 more)

### Community 11 - "Community 11"
Cohesion: 0.16
Nodes (17): BLUE, drawBack(), drawCardBase(), drawFront(), INK, LINE, MUTED, NAVY (+9 more)

### Community 12 - "Community 12"
Cohesion: 0.16
Nodes (7): HR_ROLES, View, AccessDeniedViewProps, useRole(), useSession(), ActivityEvent, useSessionTimeout()

### Community 13 - "Community 13"
Cohesion: 0.17
Nodes (10): 17e7f05 feat(auth): implement AuthController for status endpoint req/res parsing, 5746950 feat(supabase): migrate server Supabase client configuration to TypeScript, 71f7936 feat(app): configure Express application bootstrap and start entry point in TypeScript, 868a8b2 feat(auth): implement auth route handlers in TypeScript, 8bc3338 feat(app): refactor routes mapping and wire up global error handling middleware in Express app, 9d5804f feat(auth): implement AuthService database connection checks, dc181dc feat(shared): implement global Express error handling middleware, authController (+2 more)

### Community 14 - "Community 14"
Cohesion: 0.16
Nodes (11): ApplicantProfile, ApplicationReviewDecision, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, SubmitApplicationRequest, SubmitApplicationResponse, callSubmitApplication() (+3 more)

### Community 15 - "Community 15"
Cohesion: 0.19
Nodes (7): CardProps, LoginFormProps, Theme, ThemeContext, ThemeContextType, ThemeProvider(), useTheme()

### Community 16 - "Community 16"
Cohesion: 0.28
Nodes (13): main, 05fb842 feat(supabase): migrate Supabase client configuration to TypeScript, 0e1cb93 docs(supabase): add initial schema migration file, 0fe538b feat(supabase): integrate Supabase into server and client with connection status, 1d611e3 chore(assets): add landing page hero image asset, 224764e feat(auth): implement responsive split-screen login page with Supabase integration, 588e924 feat(supabase): apply final TMJ schema migration to remote database, 5c79623 style(styles): add global CSS rules for unauthenticated landing page (+5 more)

### Community 17 - "Community 17"
Cohesion: 0.17
Nodes (6): 275156f story: US-3.1 HR Staff Deployment Records CRUD, 496ca17 story: US-3.0 HR Staff Login Credentials, SessionTimeoutWarningProps, AuthController, AuthenticatedRequest, HR_ROLES

### Community 18 - "Community 18"
Cohesion: 0.27
Nodes (1): WorkerService

### Community 19 - "Community 19"
Cohesion: 0.26
Nodes (7): Providers(), ProvidersProps, queryClient, router, 6ffaf9c feat(app): add bootstrap components, query client, and route definitions in TypeScript, 78c0cb3 feat(frontend): set up TypeScript entry point and Vite environment types, b00351d chore(config): configure TypeScript and dependencies on the server

### Community 20 - "Community 20"
Cohesion: 0.21
Nodes (5): AlertBannerProps, styles, DocumentUploadProps, ErrorTextProps, cn()

### Community 21 - "Community 21"
Cohesion: 0.29
Nodes (8): addYears(), buildIdCardData(), formatDate(), IdCardService, pad(), toDateOnly(), GeneratedDocumentRow, IdCardType

### Community 22 - "Community 22"
Cohesion: 0.24
Nodes (7): 894d9af story: US-2.1 View Worker Information & Deployment Records, f0c84e1 story: US-2.2 View Worker Compliance Requirements, WorkerDashboardViewProps, useMarkNotificationRead(), useWorkerDashboard(), WORKER_DASHBOARD_QUERY_KEY, WorkerDashboardData

### Community 23 - "Community 23"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 24 - "Community 24"
Cohesion: 0.22
Nodes (8): 6ded36d feat(dashboard): add post-login analytics workspace, d797ad6 bd init: initialize beads issue tracking, dfb16b8 feat(dashboard): align layout with reference design, DashboardProps, distribution, history, navigation, renewals

### Community 25 - "Community 25"
Cohesion: 0.20
Nodes (7): CLIENT_SORT_COLUMNS, EMPLOYEE_SORT_COLUMNS, HrController, HrClientSortColumn, HrEmployeeSortColumn, HrSortDirection, writeAuditLog()

### Community 26 - "Community 26"
Cohesion: 0.28
Nodes (5): HrRoleValidation, supabase, supabaseAnonKey, supabaseUrl, WorkerController

### Community 27 - "Community 27"
Cohesion: 0.31
Nodes (7): 06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables, 5744cc5 feat(landing): style landing page layout and assets to match Figma spec, c66129e feat(marketing): create responsive landing page, c76f190 feat(marketing): match landing page to figma frame, contactIcons, LandingPageProps, serviceIcons

### Community 28 - "Community 28"
Cohesion: 0.33
Nodes (6): validateApplication(), validatePagibigNumber(), validatePhilhealthNumber(), validateSssNumber(), validateTinNumber(), ValidationError

### Community 29 - "Community 29"
Cohesion: 0.25
Nodes (4): 2af086d story: US-3.5 Generate Trainee & Regular ID Templates, 76e29fc story: US-3.4 HR Staff Review Online Application, target, IdCardData

### Community 30 - "Community 30"
Cohesion: 0.29
Nodes (6): coeController, controller, hrController, hrRoles, idCardController, workerRouter

### Community 31 - "Community 31"
Cohesion: 0.53
Nodes (5): authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), getAccessToken(), markNotificationRead()

### Community 32 - "Community 32"
Cohesion: 0.40
Nodes (4): 0f45676 feat(config): configure @tailwindcss/vite plugin and import Tailwind in global stylesheet, 2f189bd chore(config): install Tailwind CSS v4 and @tailwindcss/vite plugin packages, 5421b20 feat(app): integrate unauthenticated landing page routing state and view toggles, 7c5d44e feat(style): convert client styles to tailwind css with dynamic themes

### Community 33 - "Community 33"
Cohesion: 0.33
Nodes (2): 4700607 story: US-2.0 Deployed Worker Login Credentials, AuthService

### Community 34 - "Community 34"
Cohesion: 0.33
Nodes (2): ModalProps, SuccessModalProps

### Community 35 - "Community 35"
Cohesion: 0.40
Nodes (4): http, https, MODEL_MAPPINGS, server

### Community 36 - "Community 36"
Cohesion: 0.40
Nodes (2): ReviewRowProps, ReviewSectionProps

### Community 37 - "Community 37"
Cohesion: 0.50
Nodes (2): Step, StepperProps

### Community 38 - "Community 38"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 39 - "Community 39"
Cohesion: 0.67
Nodes (2): sb, tables

### Community 40 - "Community 40"
Cohesion: 0.67
Nodes (2): resolver, schema

### Community 41 - "Community 41"
Cohesion: 1.00
Nodes (1): sb

### Community 42 - "Community 42"
Cohesion: 1.00
Nodes (1): sb

## Knowledge Gaps
- **189 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+184 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 18`** (1 nodes): `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 23`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 33`** (2 nodes): `4700607 story: US-2.0 Deployed Worker Login Credentials`, `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 34`** (2 nodes): `ModalProps`, `SuccessModalProps`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 36`** (2 nodes): `ReviewRowProps`, `ReviewSectionProps`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 37`** (2 nodes): `Step`, `StepperProps`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 38`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 39`** (2 nodes): `sb`, `tables`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 40`** (2 nodes): `resolver`, `schema`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 41`** (1 nodes): `sb`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 42`** (1 nodes): `sb`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `Community 26` to `Community 6`, `Community 2`, `Community 31`, `Community 12`, `Community 15`, `Community 17`, `Community 14`, `Community 33`, `Community 8`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Why does `WorkerService` connect `Community 18` to `Community 1`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 23` to `Community 14`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _189 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05656565656565657 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08907563025210084 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._