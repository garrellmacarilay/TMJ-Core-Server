# Graph Report - .  (2026-10-16)

## Corpus Check
- 128 files · ~91,102 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 725 nodes · 1267 edges · 40 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 528 · MODIFIES: 202 · imports: 155 · imports_from: 105 · calls: 84 · ON_BRANCH: 48 · PARENT_OF: 47 · method: 35 · references: 32 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5 · cites: 2


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 128 · Candidates: 383
- Excluded: 13 untracked · 17143 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `b1ab0e5`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `supabase` - 19 edges
2. `authHeaders()` - 16 edges
3. `WorkerService` - 16 edges
4. `public.profiles` - 14 edges
5. `cn()` - 12 edges
6. `public.submit_application()` - 12 edges
7. `ApplicantService` - 11 edges
8. `public.employees` - 10 edges
9. `authHeaders()` - 8 edges
10. `getRequestIp()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 6 → community 0_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 6 → community 5_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --PARENT_OF--> `6ded36d feat(dashboard): add post-login analytics workspace`  [EXTRACTED]
  git → git  _Bridges community 0 → community 16_
- `14008c8 story: US-3.9 Master List Management` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 10 → community 0_
- `14008c8 story: US-3.9 Master List Management` --PARENT_OF--> `9425628 story: US-3.11 Data Integrity & Record Immutability`  [EXTRACTED]
  git → git  _Bridges community 10 → community 20_

## Communities

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (16): sb, http, https, MODEL_MAPPINGS, server, sb, sb, sb (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 38 - "Community 38"
Cohesion: 0.67
Nodes (2): schema, resolver

### Community 11 - "Community 11"
Cohesion: 0.16
Nodes (10): View, HR_ROLES, HrRoleValidation, useSession(), ActivityEvent, useSessionTimeout(), supabaseUrl, supabaseAnonKey (+2 more)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (48): ProvidersProps, Providers(), queryClient, router, CardProps, Theme, ThemeContextType, ThemeContext (+40 more)

### Community 34 - "Community 34"
Cohesion: 0.53
Nodes (5): getAccessToken(), authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), markNotificationRead()

### Community 9 - "Community 9"
Cohesion: 0.09
Nodes (14): useRole(), RecordStatus, ViewState, DeploymentRecordsProps, RecordFormModalProps, useHrRecords(), useCreateHrRecord(), useArchiveHrRecord() (+6 more)

### Community 23 - "Community 23"
Cohesion: 0.24
Nodes (7): WORKER_DASHBOARD_QUERY_KEY, useWorkerDashboard(), useMarkNotificationRead(), WorkerDashboardData, WorkerDashboardViewProps, 894d9af story: US-2.1 View Worker Information & Deployment Records, f0c84e1 story: US-2.2 View Worker Compliance Requirements

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (39): EmployeeRecord, GovernmentIdentifiers, Deployment, EmployeeRequirement, WorkerNotification, ApplicationSubmissionResult, ApplicantLegalInformation, ApplicantEducationalBackground (+31 more)

### Community 13 - "Community 13"
Cohesion: 0.11
Nodes (16): PersonalInformation, EducationalBackground, EmploymentHistory, personalInfoSchema, legalInfoSchema, educationEntrySchema, employmentEntrySchema, documentEntrySchema (+8 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (26): cn(), APPLICATION_QUEUE_QUERY_KEY, APPLICATION_REVIEW_QUERY_KEY, useApplicationQueue(), useApplicationForReview(), useUpdateApplicationData(), useDecideApplication(), EducationLevel (+18 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (13): navigation, DashboardProps, Dashboard(), useAnalyticsDashboard(), useComplianceOverview(), useComplianceAlerts(), 6ded36d feat(dashboard): add post-login analytics workspace, d797ad6 bd init: initialize beads issue tracking (+5 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (22): getAccessToken(), authHeaders(), ApplicantProfile, fetchMyProfile(), SubmitApplicationRequest, SubmitApplicationResponse, submitApplication(), UploadFileResult (+14 more)

### Community 18 - "Community 18"
Cohesion: 0.16
Nodes (11): ApplicationStatus, ApplicantProfile, ApplicationReviewListItem, ApplicationReviewDetail, ApplicationReviewDecision, SubmitApplicationRequest, SubmitApplicationResponse, callSubmitApplication() (+3 more)

### Community 19 - "Community 19"
Cohesion: 0.15
Nodes (6): AccessDeniedViewProps, SessionTimeoutWarningProps, AuthenticatedRequest, HR_ROLES, 275156f story: US-3.1 HR Staff Deployment Records CRUD, 496ca17 story: US-3.0 HR Staff Login Credentials

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (45): getAccessToken(), authHeaders(), HrProfileSummary, ComplianceBadge, HrRequirementSummary, HrDeploymentRecord, HrDeploymentRecordWithRequirements, HrRequirementStatus (+37 more)

### Community 33 - "Community 33"
Cohesion: 0.29
Nodes (5): CoePreviewModalProps, formatDate(), CoePreviewPaper(), useCoePreview(), useGenerateCoe()

### Community 24 - "Community 24"
Cohesion: 0.22
Nodes (8): IdCardPreviewModalProps, DownloadAction, formatDate(), THEME, FrontFace(), BackFace(), useIdCardPreview(), useGenerateIdCard()

### Community 10 - "Community 10"
Cohesion: 0.11
Nodes (13): MasterTab, SortDirection, PROFILE_STATUSES, MasterListProps, useHrReference(), useEmployeeMaster(), useClientMaster(), downloadCsv() (+5 more)

### Community 17 - "Community 17"
Cohesion: 0.13
Nodes (13): HR_RECORDS_QUERY_KEY, HR_RECORD_QUERY_KEY, HR_REFERENCE_QUERY_KEY, HR_ANALYTICS_QUERY_KEY, HR_COMPLIANCE_QUERY_KEY, HR_COMPLIANCE_ALERTS_QUERY_KEY, EscalationHistory, useHrRecord() (+5 more)

### Community 26 - "Community 26"
Cohesion: 0.18
Nodes (10): root, authController, authService, loginForm, roleMiddleware, authRoutes, appTsx, authApi (+2 more)

### Community 27 - "Community 27"
Cohesion: 0.18
Nodes (10): root, workerService, hrController, workerRoutes, alertsRouteLineIdx, detailRouteLineIdx, useHrRecords, dashboard (+2 more)

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (9): root, workerService, hrController, workerRoutes, dashboard, useHrRecords, deploymentRecords, srcDir (+1 more)

### Community 30 - "Community 30"
Cohesion: 0.20
Nodes (9): root, workerService, hrController, auditWriteBlocks, applicantService, applicantBlocks, auditUtil, srcDir (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.18
Nodes (8): target, workerRouter, controller, hrController, idCardController, coeController, hrRoles, 2af086d story: US-3.5 Generate Trainee & Regular ID Templates

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (27): ApplicantController, applicantRouter, controller, hrRoles, ID_CARD_TYPES, IdCardController, WorkerController, IdCardType (+19 more)

### Community 28 - "Community 28"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 39 - "Community 39"
Cohesion: 1.00
Nodes (2): ApplicantDocument, ApplicantDocumentWithPreview

### Community 25 - "Community 25"
Cohesion: 0.25
Nodes (6): AuthController, CoeController, AuditAction, getRequestIp(), writeAuditLog(), logAudit()

### Community 36 - "Community 36"
Cohesion: 0.50
Nodes (1): AuthService

### Community 20 - "Community 20"
Cohesion: 0.18
Nodes (9): COMPLIANCE_BADGES, EMPLOYEE_SORT_COLUMNS, CLIENT_SORT_COLUMNS, HrController, 88c3e40 story: US-4.3 Multi-Criteria Record Filtering, 9425628 story: US-3.11 Data Integrity & Record Immutability, b1279c6 story: US-4.2 Automated Enterprise Compliance Monitoring, b1ab0e5 story: US-4.4 Persistent Compliance Alerts for Management (+1 more)

### Community 21 - "Community 21"
Cohesion: 0.19
Nodes (7): CoeService, buildCoeData(), HrDeploymentRecord, HrDeploymentRecordWithRequirements, HrDeploymentDetail, GeneratedDocumentRow, CoeData

### Community 35 - "Community 35"
Cohesion: 0.40
Nodes (5): NAVY, INK, MUTED, renderCoePdf(), wrapText()

### Community 14 - "Community 14"
Cohesion: 0.16
Nodes (17): NAVY, BLUE, WHITE, INK, MUTED, LINE, TRAINEE_THEME, REGULAR_THEME (+9 more)

### Community 31 - "Community 31"
Cohesion: 0.38
Nodes (6): pad(), toDateOnly(), formatDate(), addYears(), IdCardService, buildIdCardData()

### Community 15 - "Community 15"
Cohesion: 0.20
Nodes (3): sanitizeOrFilterValue(), summarizeRequirements(), WorkerService

### Community 37 - "Community 37"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 32 - "Community 32"
Cohesion: 0.33
Nodes (6): validateSssNumber(), validatePhilhealthNumber(), validatePagibigNumber(), validateTinNumber(), ValidationError, validateApplication()

### Community 7 - "Community 7"
Cohesion: 0.16
Nodes (24): public.roles, public.profiles, auth.users, public.categories, public.requirements, public.client_companies, public.positions, public.personal_information (+16 more)

### Community 12 - "Community 12"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicants, public.requirements, public.file_assets, public.applicant_legal_information, public.applicant_educational_background, public.applicant_employment_history, trg_applicant_documents_updated_at (+10 more)

## Knowledge Gaps
- **251 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+246 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 38`** (2 nodes): `schema`, `resolver`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 28`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 39`** (2 nodes): `ApplicantDocument`, `ApplicantDocumentWithPreview`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 36`** (1 nodes): `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 37`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `WorkerService` connect `Community 15` to `Community 3`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Why does `supabase` connect `Community 11` to `Community 8`, `Community 2`, `Community 34`, `Community 0`, `Community 25`, `Community 4`, `Community 9`, `Community 19`, `Community 18`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 28` to `Community 18`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _251 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 6` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._
- **Should `Community 5` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.054987212276214836 - nodes in this community are weakly interconnected._