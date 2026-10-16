# Graph Report - .  (2026-10-16)

## Corpus Check
- 127 files · ~83,645 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 685 nodes · 1198 edges · 39 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 493 · MODIFIES: 189 · imports: 146 · imports_from: 105 · calls: 78 · ON_BRANCH: 46 · PARENT_OF: 45 · method: 33 · references: 32 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5 · cites: 2


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 127 · Candidates: 364
- Excluded: 10 untracked · 10937 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `b1279c6`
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
  git → git  _Bridges community 7 → community 1_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 7 → community 4_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 0 → community 1_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --PARENT_OF--> `6ded36d feat(dashboard): add post-login analytics workspace`  [EXTRACTED]
  git → git  _Bridges community 0 → community 21_
- `14008c8 story: US-3.9 Master List Management` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 16 → community 1_

## Communities

### Community 7 - "Community 7"
Cohesion: 0.08
Nodes (14): sb, sb, sb, sb, sb, sb, sb, sb (+6 more)

### Community 36 - "Community 36"
Cohesion: 0.40
Nodes (4): http, https, MODEL_MAPPINGS, server

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 20 - "Community 20"
Cohesion: 0.18
Nodes (6): View, HR_ROLES, AccessDeniedViewProps, useSession(), ActivityEvent, useSessionTimeout()

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (34): ProvidersProps, Providers(), queryClient, router, ThemeProvider(), app, authRouter, authController (+26 more)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (23): CardProps, Theme, ThemeContextType, ThemeContext, useTheme(), cn(), LoginFormProps, serviceIcons (+15 more)

### Community 35 - "Community 35"
Cohesion: 0.53
Nodes (5): getAccessToken(), authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), markNotificationRead()

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (10): useRole(), RecordStatus, ViewState, DeploymentRecordsProps, RecordFormModalProps, ComplianceStatus, paginationIcons, DeploymentRecord (+2 more)

### Community 27 - "Community 27"
Cohesion: 0.24
Nodes (7): WORKER_DASHBOARD_QUERY_KEY, useWorkerDashboard(), useMarkNotificationRead(), WorkerDashboardData, WorkerDashboardViewProps, 894d9af story: US-2.1 View Worker Information & Deployment Records, f0c84e1 story: US-2.2 View Worker Compliance Requirements

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (20): ApplicationSubmissionResult, ApplicantLegalInformation, ApplicantEducationalBackground, ApplicantEmploymentHistory, ApplicantDocument, ApplicantStageHistory, Applicant, ApplicantDocumentWithPreview (+12 more)

### Community 15 - "Community 15"
Cohesion: 0.11
Nodes (15): EmployeeRecord, GovernmentIdentifiers, Deployment, EmployeeRequirement, WorkerNotification, HrRequirementStatus, HrRequirementSummary, ClientCompany (+7 more)

### Community 13 - "Community 13"
Cohesion: 0.11
Nodes (16): PersonalInformation, EducationalBackground, EmploymentHistory, personalInfoSchema, legalInfoSchema, educationEntrySchema, employmentEntrySchema, documentEntrySchema (+8 more)

### Community 21 - "Community 21"
Cohesion: 0.18
Nodes (11): distribution, upcomingRenewals(), navigation, DashboardProps, Dashboard(), useComplianceOverview(), 6ded36d feat(dashboard): add post-login analytics workspace, d797ad6 bd init: initialize beads issue tracking (+3 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (22): getAccessToken(), authHeaders(), ApplicantProfile, fetchMyProfile(), SubmitApplicationRequest, SubmitApplicationResponse, submitApplication(), UploadFileResult (+14 more)

### Community 10 - "Community 10"
Cohesion: 0.12
Nodes (15): APPLICATION_QUEUE_QUERY_KEY, APPLICATION_REVIEW_QUERY_KEY, useApplicationQueue(), useApplicationForReview(), useUpdateApplicationData(), useDecideApplication(), EducationLevel, StatusFilter (+7 more)

### Community 23 - "Community 23"
Cohesion: 0.19
Nodes (9): ApplicationStatus, ApplicantProfile, ApplicationReviewListItem, ApplicationReviewDetail, ApplicationReviewDecision, callSubmitApplication(), UploadFileResult, registerFileAsset() (+1 more)

### Community 26 - "Community 26"
Cohesion: 0.24
Nodes (5): HrRoleValidation, supabaseUrl, supabaseAnonKey, supabase, AuthenticatedRequest

### Community 34 - "Community 34"
Cohesion: 0.29
Nodes (4): SessionTimeoutWarningProps, HR_ROLES, 275156f story: US-3.1 HR Staff Deployment Records CRUD, 496ca17 story: US-3.0 HR Staff Login Credentials

### Community 3 - "Community 3"
Cohesion: 0.08
Nodes (36): getAccessToken(), authHeaders(), HrProfileSummary, ComplianceBadge, HrRequirementSummary, HrDeploymentRecord, HrDeploymentRecordWithRequirements, HrRequirementStatus (+28 more)

### Community 25 - "Community 25"
Cohesion: 0.18
Nodes (7): CoePreviewModalProps, formatDate(), CoePreviewPaper(), useCoePreview(), useGenerateCoe(), AlertBannerProps, styles

### Community 28 - "Community 28"
Cohesion: 0.22
Nodes (8): IdCardPreviewModalProps, DownloadAction, formatDate(), THEME, FrontFace(), BackFace(), useIdCardPreview(), useGenerateIdCard()

### Community 19 - "Community 19"
Cohesion: 0.15
Nodes (7): MasterTab, SortDirection, PROFILE_STATUSES, MasterListProps, useHrReference(), useEmployeeMaster(), downloadCsv()

### Community 17 - "Community 17"
Cohesion: 0.13
Nodes (15): HR_RECORDS_QUERY_KEY, HR_RECORD_QUERY_KEY, HR_REFERENCE_QUERY_KEY, HR_COMPLIANCE_QUERY_KEY, useHrRecords(), useHrRecord(), useCreateHrRecord(), useUpdateHrRecord() (+7 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (13): RFC-4180, target, srcDir, tmpFile, scriptPath, workerRouter, controller, hrController (+5 more)

### Community 29 - "Community 29"
Cohesion: 0.18
Nodes (10): root, authController, authService, loginForm, roleMiddleware, authRoutes, appTsx, authApi (+2 more)

### Community 31 - "Community 31"
Cohesion: 0.20
Nodes (9): root, workerService, hrController, workerRoutes, dashboard, useHrRecords, deploymentRecords, srcDir (+1 more)

### Community 32 - "Community 32"
Cohesion: 0.20
Nodes (9): root, workerService, hrController, auditWriteBlocks, applicantService, applicantBlocks, auditUtil, srcDir (+1 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (28): ApplicantController, applicantRouter, controller, hrRoles, CoeController, ID_CARD_TYPES, IdCardController, WorkerController (+20 more)

### Community 30 - "Community 30"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 24 - "Community 24"
Cohesion: 0.23
Nodes (8): AuthController, AuditAction, getRequestIp(), writeAuditLog(), logAudit(), 4700607 story: US-2.0 Deployed Worker Login Credentials, 9425628 story: US-3.11 Data Integrity & Record Immutability, d7eaf50 story: US-4.0 HR Manager & Admin Login

### Community 37 - "Community 37"
Cohesion: 0.50
Nodes (1): AuthService

### Community 22 - "Community 22"
Cohesion: 0.15
Nodes (9): COMPLIANCE_BADGES, EMPLOYEE_SORT_COLUMNS, CLIENT_SORT_COLUMNS, HrController, ComplianceBadge, HrEmployeeSortColumn, HrSortDirection, HrClientSortColumn (+1 more)

### Community 6 - "Community 6"
Cohesion: 0.11
Nodes (15): NAVY, INK, MUTED, renderCoePdf(), wrapText(), CoeService, buildCoeData(), pad() (+7 more)

### Community 14 - "Community 14"
Cohesion: 0.16
Nodes (17): NAVY, BLUE, WHITE, INK, MUTED, LINE, TRAINEE_THEME, REGULAR_THEME (+9 more)

### Community 18 - "Community 18"
Cohesion: 0.24
Nodes (2): sanitizeOrFilterValue(), WorkerService

### Community 38 - "Community 38"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 33 - "Community 33"
Cohesion: 0.33
Nodes (6): validateSssNumber(), validatePhilhealthNumber(), validatePagibigNumber(), validateTinNumber(), ValidationError, validateApplication()

### Community 5 - "Community 5"
Cohesion: 0.16
Nodes (24): public.roles, public.profiles, auth.users, public.categories, public.requirements, public.client_companies, public.positions, public.personal_information (+16 more)

### Community 12 - "Community 12"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicants, public.requirements, public.file_assets, public.applicant_legal_information, public.applicant_educational_background, public.applicant_employment_history, trg_applicant_documents_updated_at (+10 more)

## Knowledge Gaps
- **231 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+226 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 30`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 37`** (1 nodes): `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 18`** (2 nodes): `sanitizeOrFilterValue()`, `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 38`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `WorkerService` connect `Community 18` to `Community 15`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Why does `supabase` connect `Community 26` to `Community 8`, `Community 3`, `Community 35`, `Community 20`, `Community 0`, `Community 24`, `Community 2`, `Community 11`, `Community 34`, `Community 23`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 30` to `Community 23`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _231 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 7` be split into smaller, more focused modules?**
  _Cohesion score 0.08 - nodes in this community are weakly interconnected._
- **Should `Community 4` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.0797979797979798 - nodes in this community are weakly interconnected._