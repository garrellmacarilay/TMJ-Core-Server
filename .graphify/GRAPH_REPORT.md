# Graph Report - .  (2026-10-16)

## Corpus Check
- 125 files · ~78,926 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 648 nodes · 1140 edges · 41 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 461 · MODIFIES: 177 · imports: 141 · imports_from: 104 · calls: 75 · ON_BRANCH: 44 · PARENT_OF: 43 · method: 32 · references: 32 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5 · cites: 2


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 125 · Candidates: 347
- Excluded: 5 untracked · 10937 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `9425628`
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
10. `getRequestIp()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 8 → community 1_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 8 → community 5_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 0 → community 1_
- `14008c8 story: US-3.9 Master List Management` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 21 → community 1_
- `275156f story: US-3.1 HR Staff Deployment Records CRUD` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 16 → community 1_

## Communities

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (12): sb, sb, sb, sb, sb, sb, sb, sb (+4 more)

### Community 33 - "Community 33"
Cohesion: 0.40
Nodes (4): http, https, MODEL_MAPPINGS, server

### Community 36 - "Community 36"
Cohesion: 0.67
Nodes (2): sb, tables

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 37 - "Community 37"
Cohesion: 0.67
Nodes (2): schema, resolver

### Community 12 - "Community 12"
Cohesion: 0.18
Nodes (9): View, HR_ROLES, useSession(), ActivityEvent, useSessionTimeout(), supabaseUrl, supabaseAnonKey, supabase (+1 more)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (30): ProvidersProps, Providers(), queryClient, router, CardProps, Theme, ThemeContextType, ThemeContext (+22 more)

### Community 32 - "Community 32"
Cohesion: 0.53
Nodes (5): getAccessToken(), authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), markNotificationRead()

### Community 17 - "Community 17"
Cohesion: 0.15
Nodes (8): useRole(), MasterTab, SortDirection, PROFILE_STATUSES, MasterListProps, useHrReference(), useEmployeeMaster(), useClientMaster()

### Community 27 - "Community 27"
Cohesion: 0.28
Nodes (5): WORKER_DASHBOARD_QUERY_KEY, useWorkerDashboard(), useMarkNotificationRead(), WorkerDashboardData, WorkerDashboardViewProps

### Community 4 - "Community 4"
Cohesion: 0.10
Nodes (30): EmployeeRecord, GovernmentIdentifiers, EducationalBackground, Deployment, EmployeeRequirement, WorkerNotification, ApplicationSubmissionResult, ApplicantLegalInformation (+22 more)

### Community 14 - "Community 14"
Cohesion: 0.12
Nodes (15): PersonalInformation, EmploymentHistory, personalInfoSchema, legalInfoSchema, educationEntrySchema, employmentEntrySchema, documentEntrySchema, submitApplicationSchema (+7 more)

### Community 1 - "Community 1"
Cohesion: 0.07
Nodes (38): distribution, renewals, history, navigation, DashboardProps, app, authRouter, authController (+30 more)

### Community 13 - "Community 13"
Cohesion: 0.12
Nodes (9): RecordStatus, ComplianceStatus, ViewState, DeploymentRecordsProps, RecordFormModalProps, paginationIcons, DeploymentRecord, records (+1 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (22): getAccessToken(), authHeaders(), ApplicantProfile, fetchMyProfile(), SubmitApplicationRequest, SubmitApplicationResponse, submitApplication(), UploadFileResult (+14 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (15): APPLICATION_QUEUE_QUERY_KEY, APPLICATION_REVIEW_QUERY_KEY, useApplicationQueue(), useApplicationForReview(), useUpdateApplicationData(), useDecideApplication(), EducationLevel, StatusFilter (+7 more)

### Community 15 - "Community 15"
Cohesion: 0.16
Nodes (11): ApplicationStatus, ApplicantProfile, ApplicationReviewListItem, ApplicationReviewDetail, ApplicationReviewDecision, SubmitApplicationRequest, SubmitApplicationResponse, callSubmitApplication() (+3 more)

### Community 16 - "Community 16"
Cohesion: 0.15
Nodes (6): HrRoleValidation, AccessDeniedViewProps, SessionTimeoutWarningProps, HR_ROLES, 275156f story: US-3.1 HR Staff Deployment Records CRUD, 496ca17 story: US-3.0 HR Staff Login Credentials

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (33): getAccessToken(), authHeaders(), HrProfileSummary, HrRequirementSummary, HrDeploymentRecord, HrDeploymentRecordWithRequirements, HrRequirementStatus, AuditLogRow (+25 more)

### Community 20 - "Community 20"
Cohesion: 0.18
Nodes (7): CoePreviewModalProps, formatDate(), CoePreviewPaper(), useCoePreview(), useGenerateCoe(), AlertBannerProps, styles

### Community 23 - "Community 23"
Cohesion: 0.22
Nodes (8): IdCardPreviewModalProps, DownloadAction, formatDate(), THEME, FrontFace(), BackFace(), useIdCardPreview(), useGenerateIdCard()

### Community 18 - "Community 18"
Cohesion: 0.14
Nodes (13): HR_RECORDS_QUERY_KEY, HR_RECORD_QUERY_KEY, HR_REFERENCE_QUERY_KEY, useHrRecords(), useHrRecord(), useCreateHrRecord(), useUpdateHrRecord(), useArchiveHrRecord() (+5 more)

### Community 21 - "Community 21"
Cohesion: 0.20
Nodes (7): downloadCsv(), RFC-4180, srcDir, tmpFile, scriptPath, 14008c8 story: US-3.9 Master List Management, 9425628 story: US-3.11 Data Integrity & Record Immutability

### Community 25 - "Community 25"
Cohesion: 0.20
Nodes (9): root, workerService, hrController, auditWriteBlocks, applicantService, applicantBlocks, auditUtil, srcDir (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.18
Nodes (8): target, workerRouter, controller, hrController, idCardController, coeController, hrRoles, 2af086d story: US-3.5 Generate Trainee & Regular ID Templates

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (29): ApplicantController, applicantRouter, controller, hrRoles, CoeController, ID_CARD_TYPES, IdCardController, WorkerController (+21 more)

### Community 24 - "Community 24"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 40 - "Community 40"
Cohesion: 1.00
Nodes (2): ApplicantDocument, ApplicantDocumentWithPreview

### Community 38 - "Community 38"
Cohesion: 0.67
Nodes (2): AuthController, writeAuditLog()

### Community 34 - "Community 34"
Cohesion: 0.40
Nodes (1): AuthService

### Community 28 - "Community 28"
Cohesion: 0.22
Nodes (6): EMPLOYEE_SORT_COLUMNS, CLIENT_SORT_COLUMNS, HrController, HrEmployeeSortColumn, HrSortDirection, HrClientSortColumn

### Community 29 - "Community 29"
Cohesion: 0.25
Nodes (6): NAVY, INK, MUTED, renderCoePdf(), wrapText(), CoeData

### Community 31 - "Community 31"
Cohesion: 0.43
Nodes (3): CoeService, buildCoeData(), GeneratedDocumentRow

### Community 39 - "Community 39"
Cohesion: 0.67
Nodes (1): IdCardData

### Community 11 - "Community 11"
Cohesion: 0.16
Nodes (17): NAVY, BLUE, WHITE, INK, MUTED, LINE, TRAINEE_THEME, REGULAR_THEME (+9 more)

### Community 26 - "Community 26"
Cohesion: 0.38
Nodes (6): pad(), toDateOnly(), formatDate(), addYears(), IdCardService, buildIdCardData()

### Community 19 - "Community 19"
Cohesion: 0.25
Nodes (2): sanitizeOrFilterValue(), WorkerService

### Community 35 - "Community 35"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 30 - "Community 30"
Cohesion: 0.33
Nodes (6): validateSssNumber(), validatePhilhealthNumber(), validatePagibigNumber(), validateTinNumber(), ValidationError, validateApplication()

### Community 6 - "Community 6"
Cohesion: 0.16
Nodes (24): public.roles, public.profiles, auth.users, public.categories, public.requirements, public.client_companies, public.positions, public.personal_information (+16 more)

### Community 10 - "Community 10"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicants, public.requirements, public.file_assets, public.applicant_legal_information, public.applicant_educational_background, public.applicant_employment_history, trg_applicant_documents_updated_at (+10 more)

## Knowledge Gaps
- **209 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+204 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 36`** (2 nodes): `sb`, `tables`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 37`** (2 nodes): `schema`, `resolver`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 24`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 40`** (2 nodes): `ApplicantDocument`, `ApplicantDocumentWithPreview`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 38`** (2 nodes): `AuthController`, `writeAuditLog()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 34`** (1 nodes): `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 39`** (1 nodes): `IdCardData`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 19`** (2 nodes): `sanitizeOrFilterValue()`, `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 35`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `Community 12` to `Community 7`, `Community 16`, `Community 3`, `Community 32`, `Community 0`, `Community 38`, `Community 2`, `Community 17`, `Community 15`, `Community 34`, `Community 8`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `WorkerService` connect `Community 19` to `Community 4`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 24` to `Community 15`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _209 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 8` be split into smaller, more focused modules?**
  _Cohesion score 0.09486166007905138 - nodes in this community are weakly interconnected._
- **Should `Community 5` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05565638233514821 - nodes in this community are weakly interconnected._