# Graph Report - .  (2026-10-16)

## Corpus Check
- 123 files · ~75,340 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 636 nodes · 1119 edges · 42 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 452 · MODIFIES: 170 · imports: 139 · imports_from: 103 · calls: 75 · ON_BRANCH: 43 · PARENT_OF: 42 · method: 32 · references: 32 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5 · cites: 2


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 123 · Candidates: 330
- Excluded: 3 untracked · 10937 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `14008c8`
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
  git → git  _Bridges community 8 → community 1_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 8 → community 4_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 0 → community 1_
- `14008c8 story: US-3.9 Master List Management` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 12 → community 1_
- `275156f story: US-3.1 HR Staff Deployment Records CRUD` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 31 → community 1_

## Communities

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (28): Providers(), ProvidersProps, queryClient, router, 06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables, 5744cc5 feat(landing): style landing page layout and assets to match Figma spec, 6ffaf9c feat(app): add bootstrap components, query client, and route definitions in TypeScript, 7c5d44e feat(style): convert client styles to tailwind css with dynamic themes (+20 more)

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (35): main, 05fb842 feat(supabase): migrate Supabase client configuration to TypeScript, 0e1cb93 docs(supabase): add initial schema migration file, 0f45676 feat(config): configure @tailwindcss/vite plugin and import Tailwind in global stylesheet, 0fe538b feat(supabase): integrate Supabase into server and client with connection status, 17e7f05 feat(auth): implement AuthController for status endpoint req/res parsing, 1d611e3 chore(assets): add landing page hero image asset, 224764e feat(auth): implement responsive split-screen login page with Supabase integration (+27 more)

### Community 2 - "Community 2"
Cohesion: 0.09
Nodes (33): archiveHrRecord(), AuditLogRow, authHeaders(), buildMasterQuery(), ClientMasterRow, ClientSortColumn, CoeData, createHrRecord() (+25 more)

### Community 3 - "Community 3"
Cohesion: 0.10
Nodes (30): Applicant, ApplicantEducationalBackground, ApplicantEmploymentHistory, ApplicantFullRecord, ApplicantLegalInformation, ApplicantStageHistory, ApplicationSubmissionResult, AuditLogRow (+22 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 5 - "Community 5"
Cohesion: 0.16
Nodes (24): auth.users, on_auth_user_created, public.applicant_stage_history, public.applicants, public.categories, public.client_companies, public.deployment, public.educational_background (+16 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (22): ApplicantProfile, ApplicationCorrectionPayload, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, authHeaders(), decideApplication(), EDUCATION_LEVELS (+14 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (15): ApplicationReviewProps, DocumentPreviewCard(), EditApplicationModalProps, formatBytes(), isImage(), STATUS_STYLES, StatusFilter, ViewState (+7 more)

### Community 8 - "Community 8"
Cohesion: 0.11
Nodes (10): sb, sb, sb, sb, sb, sb, sb, sb (+2 more)

### Community 9 - "Community 9"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicant_educational_background, public.applicant_employment_history, public.applicant_legal_information, public.applicant_stage_history, public.applicants, public.file_assets, public.logs (+10 more)

### Community 10 - "Community 10"
Cohesion: 0.15
Nodes (9): HR_ROLES, View, 496ca17 story: US-3.0 HR Staff Login Credentials, f0c84e1 story: US-2.2 View Worker Compliance Requirements, AccessDeniedViewProps, SessionTimeoutWarningProps, useSession(), ActivityEvent (+1 more)

### Community 11 - "Community 11"
Cohesion: 0.16
Nodes (17): BLUE, drawBack(), drawCardBase(), drawFront(), INK, LINE, MUTED, NAVY (+9 more)

### Community 12 - "Community 12"
Cohesion: 0.13
Nodes (13): 14008c8 story: US-3.9 Master List Management, 2af086d story: US-3.5 Generate Trainee & Regular ID Templates, RFC-4180, coeController, controller, hrController, hrRoles, idCardController (+5 more)

### Community 13 - "Community 13"
Cohesion: 0.12
Nodes (9): ComplianceStatus, DeploymentRecord, DeploymentRecordsProps, navigation, paginationIcons, RecordFormModalProps, records, RecordStatus (+1 more)

### Community 14 - "Community 14"
Cohesion: 0.12
Nodes (15): documentEntrySchema, educationEntrySchema, employmentEntrySchema, initialEducation, initialEmployment, initialLegalInfo, initialPersonalInfo, legalInfoSchema (+7 more)

### Community 15 - "Community 15"
Cohesion: 0.21
Nodes (8): HrRoleValidation, 4700607 story: US-2.0 Deployed Worker Login Credentials, 894d9af story: US-2.1 View Worker Information & Deployment Records, supabase, supabaseAnonKey, supabaseUrl, AuthController, WorkerController

### Community 16 - "Community 16"
Cohesion: 0.14
Nodes (8): MasterListProps, MasterTab, PROFILE_STATUSES, SortDirection, useEmployeeMaster(), useHrReference(), useRole(), downloadCsv()

### Community 17 - "Community 17"
Cohesion: 0.13
Nodes (14): COE_PREVIEW_QUERY_KEY, HR_CLIENT_MASTER_QUERY_KEY, HR_EMPLOYEE_MASTER_QUERY_KEY, HR_RECORD_QUERY_KEY, HR_RECORDS_QUERY_KEY, HR_REFERENCE_QUERY_KEY, ID_CARD_PREVIEW_QUERY_KEY, useArchiveHrRecord() (+6 more)

### Community 18 - "Community 18"
Cohesion: 0.16
Nodes (11): ApplicantProfile, ApplicationReviewDecision, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, SubmitApplicationRequest, SubmitApplicationResponse, callSubmitApplication() (+3 more)

### Community 19 - "Community 19"
Cohesion: 0.18
Nodes (10): 76e29fc story: US-3.4 HR Staff Review Online Application, ApplicantController, applicantRouter, controller, hrRoles, sendError(), sendSuccess(), applicationDecisionSchema (+2 more)

### Community 20 - "Community 20"
Cohesion: 0.18
Nodes (7): CoeController, ID_CARD_TYPES, IdCardController, IdCardType, AuditAction, getRequestIp(), logAudit()

### Community 21 - "Community 21"
Cohesion: 0.25
Nodes (2): sanitizeOrFilterValue(), WorkerService

### Community 22 - "Community 22"
Cohesion: 0.14
Nodes (13): ApplicationDecisionInput, categorySchema, documentSchema, educationalBackgroundSchema, educationLevelSchema, employmentHistorySchema, legalInformationSchema, personalInformationSchema (+5 more)

### Community 23 - "Community 23"
Cohesion: 0.18
Nodes (7): AlertBannerProps, styles, CoePreviewModalProps, CoePreviewPaper(), formatDate(), useCoePreview(), useGenerateCoe()

### Community 24 - "Community 24"
Cohesion: 0.22
Nodes (8): BackFace(), DownloadAction, formatDate(), FrontFace(), IdCardPreviewModalProps, THEME, useGenerateIdCard(), useIdCardPreview()

### Community 25 - "Community 25"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 26 - "Community 26"
Cohesion: 0.20
Nodes (7): CLIENT_SORT_COLUMNS, EMPLOYEE_SORT_COLUMNS, HrController, HrClientSortColumn, HrEmployeeSortColumn, HrSortDirection, writeAuditLog()

### Community 27 - "Community 27"
Cohesion: 0.38
Nodes (6): addYears(), buildIdCardData(), formatDate(), IdCardService, pad(), toDateOnly()

### Community 28 - "Community 28"
Cohesion: 0.28
Nodes (5): WorkerDashboardViewProps, useMarkNotificationRead(), useWorkerDashboard(), WORKER_DASHBOARD_QUERY_KEY, WorkerDashboardData

### Community 29 - "Community 29"
Cohesion: 0.25
Nodes (6): INK, MUTED, NAVY, renderCoePdf(), wrapText(), CoeData

### Community 30 - "Community 30"
Cohesion: 0.33
Nodes (6): validateApplication(), validatePagibigNumber(), validatePhilhealthNumber(), validateSssNumber(), validateTinNumber(), ValidationError

### Community 31 - "Community 31"
Cohesion: 0.29
Nodes (3): 275156f story: US-3.1 HR Staff Deployment Records CRUD, AuthenticatedRequest, HR_ROLES

### Community 32 - "Community 32"
Cohesion: 0.43
Nodes (3): buildCoeData(), CoeService, GeneratedDocumentRow

### Community 33 - "Community 33"
Cohesion: 0.53
Nodes (5): authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), getAccessToken(), markNotificationRead()

### Community 34 - "Community 34"
Cohesion: 0.33
Nodes (2): ModalProps, SuccessModalProps

### Community 35 - "Community 35"
Cohesion: 0.40
Nodes (4): http, https, MODEL_MAPPINGS, server

### Community 36 - "Community 36"
Cohesion: 0.50
Nodes (1): AuthService

### Community 37 - "Community 37"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 38 - "Community 38"
Cohesion: 0.67
Nodes (2): sb, tables

### Community 39 - "Community 39"
Cohesion: 0.67
Nodes (2): resolver, schema

### Community 40 - "Community 40"
Cohesion: 0.67
Nodes (1): IdCardData

### Community 41 - "Community 41"
Cohesion: 1.00
Nodes (2): ApplicantDocument, ApplicantDocumentWithPreview

## Knowledge Gaps
- **200 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+195 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 21`** (2 nodes): `sanitizeOrFilterValue()`, `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 25`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 34`** (2 nodes): `ModalProps`, `SuccessModalProps`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 36`** (1 nodes): `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 37`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 38`** (2 nodes): `sb`, `tables`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 39`** (2 nodes): `resolver`, `schema`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 40`** (1 nodes): `IdCardData`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 41`** (2 nodes): `ApplicantDocument`, `ApplicantDocumentWithPreview`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `Community 15` to `Community 6`, `Community 2`, `Community 33`, `Community 10`, `Community 0`, `Community 31`, `Community 18`, `Community 20`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Why does `WorkerService` connect `Community 21` to `Community 3`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 25` to `Community 18`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _200 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.0641025641025641 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.07610993657505286 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._