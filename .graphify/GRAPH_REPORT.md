# Graph Report - .  (2026-10-16)

## Corpus Check
- 126 files · ~81,648 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 672 nodes · 1175 edges · 38 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 482 · MODIFIES: 180 · imports: 145 · imports_from: 105 · calls: 78 · ON_BRANCH: 45 · PARENT_OF: 44 · method: 33 · references: 32 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5 · cites: 2


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 126 · Candidates: 353
- Excluded: 2 untracked · 10937 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `d7eaf50`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `supabase` - 19 edges
2. `authHeaders()` - 14 edges
3. `WorkerService` - 14 edges
4. `public.profiles` - 14 edges
5. `cn()` - 12 edges
6. `public.submit_application()` - 12 edges
7. `ApplicantService` - 11 edges
8. `public.employees` - 10 edges
9. `authHeaders()` - 8 edges
10. `getRequestIp()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 6 → community 4_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 6 → community 5_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 0 → community 4_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --PARENT_OF--> `6ded36d feat(dashboard): add post-login analytics workspace`  [EXTRACTED]
  git → git  _Bridges community 0 → community 20_
- `14008c8 story: US-3.9 Master List Management` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 15 → community 4_

## Communities

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (28): Providers(), ProvidersProps, queryClient, router, 06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables, 5744cc5 feat(landing): style landing page layout and assets to match Figma spec, 7c5d44e feat(style): convert client styles to tailwind css with dynamic themes, c66129e feat(marketing): create responsive landing page (+20 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (32): 76e29fc story: US-3.4 HR Staff Review Online Application, ApplicantController, CoeController, CLIENT_SORT_COLUMNS, EMPLOYEE_SORT_COLUMNS, HrController, ID_CARD_TYPES, IdCardController (+24 more)

### Community 2 - "Community 2"
Cohesion: 0.08
Nodes (34): Applicant, ApplicantEducationalBackground, ApplicantEmploymentHistory, ApplicantFullRecord, ApplicantLegalInformation, ApplicantStageHistory, ApplicationSubmissionResult, AuditLogRow (+26 more)

### Community 3 - "Community 3"
Cohesion: 0.08
Nodes (36): archiveHrRecord(), AuditLogRow, authHeaders(), buildMasterQuery(), ClientMasterRow, ClientSortColumn, CoeData, ComplianceBadge (+28 more)

### Community 4 - "Community 4"
Cohesion: 0.10
Nodes (30): main, 05fb842 feat(supabase): migrate Supabase client configuration to TypeScript, 0e1cb93 docs(supabase): add initial schema migration file, 0f45676 feat(config): configure @tailwindcss/vite plugin and import Tailwind in global stylesheet, 0fe538b feat(supabase): integrate Supabase into server and client with connection status, 17e7f05 feat(auth): implement AuthController for status endpoint req/res parsing, 1d611e3 chore(assets): add landing page hero image asset, 224764e feat(auth): implement responsive split-screen login page with Supabase integration (+22 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (16): sb, http, https, MODEL_MAPPINGS, server, sb, sb, sb (+8 more)

### Community 7 - "Community 7"
Cohesion: 0.16
Nodes (24): auth.users, on_auth_user_created, public.applicant_stage_history, public.applicants, public.categories, public.client_companies, public.deployment, public.educational_background (+16 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (22): ApplicantProfile, ApplicationCorrectionPayload, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, authHeaders(), decideApplication(), EDUCATION_LEVELS (+14 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (15): ApplicationReviewProps, DocumentPreviewCard(), EditApplicationModalProps, formatBytes(), isImage(), STATUS_STYLES, StatusFilter, ViewState (+7 more)

### Community 10 - "Community 10"
Cohesion: 0.11
Nodes (10): ComplianceStatus, DeploymentRecord, DeploymentRecordsProps, navigation, paginationIcons, RecordFormModalProps, records, RecordStatus (+2 more)

### Community 11 - "Community 11"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicant_educational_background, public.applicant_employment_history, public.applicant_legal_information, public.applicant_stage_history, public.applicants, public.file_assets, public.logs (+10 more)

### Community 12 - "Community 12"
Cohesion: 0.11
Nodes (16): documentEntrySchema, educationEntrySchema, employmentEntrySchema, initialEducation, initialEmployment, initialLegalInfo, initialPersonalInfo, legalInfoSchema (+8 more)

### Community 13 - "Community 13"
Cohesion: 0.16
Nodes (17): BLUE, drawBack(), drawCardBase(), drawFront(), INK, LINE, MUTED, NAVY (+9 more)

### Community 14 - "Community 14"
Cohesion: 0.18
Nodes (9): HR_ROLES, View, supabase, supabaseAnonKey, supabaseUrl, useSession(), ActivityEvent, useSessionTimeout() (+1 more)

### Community 15 - "Community 15"
Cohesion: 0.13
Nodes (13): 14008c8 story: US-3.9 Master List Management, 2af086d story: US-3.5 Generate Trainee & Regular ID Templates, RFC-4180, coeController, controller, hrController, hrRoles, idCardController (+5 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (15): COE_PREVIEW_QUERY_KEY, HR_CLIENT_MASTER_QUERY_KEY, HR_COMPLIANCE_QUERY_KEY, HR_EMPLOYEE_MASTER_QUERY_KEY, HR_RECORD_QUERY_KEY, HR_RECORDS_QUERY_KEY, HR_REFERENCE_QUERY_KEY, ID_CARD_PREVIEW_QUERY_KEY (+7 more)

### Community 17 - "Community 17"
Cohesion: 0.24
Nodes (2): sanitizeOrFilterValue(), WorkerService

### Community 18 - "Community 18"
Cohesion: 0.15
Nodes (6): HrRoleValidation, 275156f story: US-3.1 HR Staff Deployment Records CRUD, 496ca17 story: US-3.0 HR Staff Login Credentials, AccessDeniedViewProps, SessionTimeoutWarningProps, HR_ROLES

### Community 19 - "Community 19"
Cohesion: 0.15
Nodes (7): MasterListProps, MasterTab, PROFILE_STATUSES, SortDirection, useEmployeeMaster(), useHrReference(), downloadCsv()

### Community 20 - "Community 20"
Cohesion: 0.18
Nodes (11): 6ded36d feat(dashboard): add post-login analytics workspace, d797ad6 bd init: initialize beads issue tracking, dfb16b8 feat(dashboard): align layout with reference design, Dashboard(), DashboardProps, distribution, history, navigation (+3 more)

### Community 21 - "Community 21"
Cohesion: 0.19
Nodes (9): ApplicantProfile, ApplicationReviewDecision, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, callSubmitApplication(), createSignedUrl(), registerFileAsset() (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.19
Nodes (7): buildCoeData(), CoeService, CoeData, GeneratedDocumentRow, HrDeploymentDetail, HrDeploymentRecord, HrDeploymentRecordWithRequirements

### Community 23 - "Community 23"
Cohesion: 0.18
Nodes (7): AlertBannerProps, styles, CoePreviewModalProps, CoePreviewPaper(), formatDate(), useCoePreview(), useGenerateCoe()

### Community 24 - "Community 24"
Cohesion: 0.24
Nodes (7): 894d9af story: US-2.1 View Worker Information & Deployment Records, f0c84e1 story: US-2.2 View Worker Compliance Requirements, WorkerDashboardViewProps, useMarkNotificationRead(), useWorkerDashboard(), WORKER_DASHBOARD_QUERY_KEY, WorkerDashboardData

### Community 25 - "Community 25"
Cohesion: 0.22
Nodes (8): BackFace(), DownloadAction, formatDate(), FrontFace(), IdCardPreviewModalProps, THEME, useGenerateIdCard(), useIdCardPreview()

### Community 26 - "Community 26"
Cohesion: 0.18
Nodes (10): appTsx, authApi, authController, authRoutes, authService, loginForm, roleMiddleware, root (+2 more)

### Community 27 - "Community 27"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 28 - "Community 28"
Cohesion: 0.27
Nodes (6): 9425628 story: US-3.11 Data Integrity & Record Immutability, d7eaf50 story: US-4.0 HR Manager & Admin Login, AuthController, AuditAction, writeAuditLog(), logAudit()

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (9): applicantBlocks, applicantService, auditUtil, auditWriteBlocks, hrController, root, srcDir, tmpFile (+1 more)

### Community 30 - "Community 30"
Cohesion: 0.38
Nodes (6): addYears(), buildIdCardData(), formatDate(), IdCardService, pad(), toDateOnly()

### Community 31 - "Community 31"
Cohesion: 0.33
Nodes (6): validateApplication(), validatePagibigNumber(), validatePhilhealthNumber(), validateSssNumber(), validateTinNumber(), ValidationError

### Community 32 - "Community 32"
Cohesion: 0.53
Nodes (5): authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), getAccessToken(), markNotificationRead()

### Community 33 - "Community 33"
Cohesion: 0.40
Nodes (5): INK, MUTED, NAVY, renderCoePdf(), wrapText()

### Community 34 - "Community 34"
Cohesion: 0.40
Nodes (1): AuthService

### Community 35 - "Community 35"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 36 - "Community 36"
Cohesion: 0.67
Nodes (2): resolver, schema

### Community 37 - "Community 37"
Cohesion: 1.00
Nodes (2): ApplicantDocument, ApplicantDocumentWithPreview

## Knowledge Gaps
- **221 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+216 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 17`** (2 nodes): `sanitizeOrFilterValue()`, `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 27`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 34`** (1 nodes): `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 35`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 36`** (2 nodes): `resolver`, `schema`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 37`** (2 nodes): `ApplicantDocument`, `ApplicantDocumentWithPreview`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `WorkerService` connect `Community 17` to `Community 2`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Why does `supabase` connect `Community 14` to `Community 8`, `Community 18`, `Community 3`, `Community 32`, `Community 0`, `Community 28`, `Community 1`, `Community 10`, `Community 21`, `Community 34`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 27` to `Community 21`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _221 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05649350649350649 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.057004830917874394 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.07564102564102564 - nodes in this community are weakly interconnected._