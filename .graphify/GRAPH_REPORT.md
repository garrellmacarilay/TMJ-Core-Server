# Graph Report - .  (2026-10-16)

## Corpus Check
- 127 files · ~86,094 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 697 nodes · 1222 edges · 38 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 503 · MODIFIES: 194 · imports: 149 · imports_from: 105 · calls: 81 · ON_BRANCH: 47 · PARENT_OF: 46 · method: 34 · references: 32 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5 · cites: 2


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 127 · Candidates: 374
- Excluded: 2 untracked · 10937 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `88c3e40`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `supabase` - 19 edges
2. `authHeaders()` - 15 edges
3. `WorkerService` - 15 edges
4. `public.profiles` - 14 edges
5. `cn()` - 12 edges
6. `public.submit_application()` - 12 edges
7. `ApplicantService` - 11 edges
8. `public.employees` - 10 edges
9. `authHeaders()` - 8 edges
10. `getRequestIp()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 7 → community 0_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 7 → community 4_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --PARENT_OF--> `6ded36d feat(dashboard): add post-login analytics workspace`  [EXTRACTED]
  git → git  _Bridges community 0 → community 19_
- `14008c8 story: US-3.9 Master List Management` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 24 → community 0_
- `275156f story: US-3.1 HR Staff Deployment Records CRUD` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 14 → community 0_

## Communities

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (48): Providers(), ProvidersProps, queryClient, router, main, 05fb842 feat(supabase): migrate Supabase client configuration to TypeScript, 06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables, 0e1cb93 docs(supabase): add initial schema migration file (+40 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (26): AlertBannerProps, styles, ApplicationReviewProps, DocumentPreviewCard(), EditApplicationModalProps, formatBytes(), isImage(), STATUS_STYLES (+18 more)

### Community 2 - "Community 2"
Cohesion: 0.08
Nodes (39): archiveHrRecord(), AuditLogRow, authHeaders(), buildMasterQuery(), ClientMasterRow, ClientSortColumn, CoeData, ComplianceAlert (+31 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (27): 76e29fc story: US-3.4 HR Staff Review Online Application, ApplicantController, ID_CARD_TYPES, IdCardController, WorkerController, applicantRouter, controller, hrRoles (+19 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 5 - "Community 5"
Cohesion: 0.16
Nodes (24): auth.users, on_auth_user_created, public.applicant_stage_history, public.applicants, public.categories, public.client_companies, public.deployment, public.educational_background (+16 more)

### Community 6 - "Community 6"
Cohesion: 0.11
Nodes (15): INK, MUTED, NAVY, renderCoePdf(), wrapText(), buildCoeData(), CoeService, addYears() (+7 more)

### Community 7 - "Community 7"
Cohesion: 0.08
Nodes (14): sb, http, https, MODEL_MAPPINGS, server, sb, sb, sb (+6 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (22): ApplicantProfile, ApplicationCorrectionPayload, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, authHeaders(), decideApplication(), EDUCATION_LEVELS (+14 more)

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (20): Applicant, ApplicantDocument, ApplicantDocumentWithPreview, ApplicantEducationalBackground, ApplicantEmploymentHistory, ApplicantFullRecord, ApplicantLegalInformation, ApplicantStageHistory (+12 more)

### Community 10 - "Community 10"
Cohesion: 0.10
Nodes (16): 2af086d story: US-3.5 Generate Trainee & Regular ID Templates, BackFace(), DownloadAction, formatDate(), FrontFace(), IdCardPreviewModalProps, THEME, useGenerateIdCard() (+8 more)

### Community 11 - "Community 11"
Cohesion: 0.10
Nodes (17): AuditLogRow, ClientCompany, ComplianceAlert, ComplianceAlertsResult, ComplianceOverview, Deployment, EmployeeRecord, EmployeeRequirement (+9 more)

### Community 12 - "Community 12"
Cohesion: 0.11
Nodes (11): ComplianceStatus, DeploymentRecord, DeploymentRecordsProps, navigation, paginationIcons, RecordFormModalProps, records, RecordStatus (+3 more)

### Community 13 - "Community 13"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicant_educational_background, public.applicant_employment_history, public.applicant_legal_information, public.applicant_stage_history, public.applicants, public.file_assets, public.logs (+10 more)

### Community 14 - "Community 14"
Cohesion: 0.16
Nodes (10): HrRoleValidation, 275156f story: US-3.1 HR Staff Deployment Records CRUD, 496ca17 story: US-3.0 HR Staff Login Credentials, supabase, supabaseAnonKey, supabaseUrl, ActivityEvent, useSessionTimeout() (+2 more)

### Community 15 - "Community 15"
Cohesion: 0.11
Nodes (16): documentEntrySchema, educationEntrySchema, employmentEntrySchema, initialEducation, initialEmployment, initialLegalInfo, initialPersonalInfo, legalInfoSchema (+8 more)

### Community 16 - "Community 16"
Cohesion: 0.16
Nodes (17): BLUE, drawBack(), drawCardBase(), drawFront(), INK, LINE, MUTED, NAVY (+9 more)

### Community 17 - "Community 17"
Cohesion: 0.12
Nodes (14): COE_PREVIEW_QUERY_KEY, EscalationHistory, HR_CLIENT_MASTER_QUERY_KEY, HR_COMPLIANCE_ALERTS_QUERY_KEY, HR_COMPLIANCE_QUERY_KEY, HR_EMPLOYEE_MASTER_QUERY_KEY, HR_RECORD_QUERY_KEY, HR_RECORDS_QUERY_KEY (+6 more)

### Community 18 - "Community 18"
Cohesion: 0.23
Nodes (2): sanitizeOrFilterValue(), WorkerService

### Community 19 - "Community 19"
Cohesion: 0.16
Nodes (12): 6ded36d feat(dashboard): add post-login analytics workspace, d797ad6 bd init: initialize beads issue tracking, dfb16b8 feat(dashboard): align layout with reference design, Dashboard(), DashboardProps, distribution, history, navigation (+4 more)

### Community 20 - "Community 20"
Cohesion: 0.15
Nodes (10): 88c3e40 story: US-4.3 Multi-Criteria Record Filtering, b1279c6 story: US-4.2 Automated Enterprise Compliance Monitoring, CLIENT_SORT_COLUMNS, COMPLIANCE_BADGES, EMPLOYEE_SORT_COLUMNS, HrController, ComplianceBadge, HrClientSortColumn (+2 more)

### Community 21 - "Community 21"
Cohesion: 0.15
Nodes (8): MasterListProps, MasterTab, PROFILE_STATUSES, SortDirection, useClientMaster(), useEmployeeMaster(), useHrReference(), useRole()

### Community 22 - "Community 22"
Cohesion: 0.17
Nodes (5): HR_ROLES, View, AccessDeniedViewProps, SessionTimeoutWarningProps, useSession()

### Community 23 - "Community 23"
Cohesion: 0.19
Nodes (9): ApplicantProfile, ApplicationReviewDecision, ApplicationReviewDetail, ApplicationReviewListItem, ApplicationStatus, callSubmitApplication(), createSignedUrl(), registerFileAsset() (+1 more)

### Community 24 - "Community 24"
Cohesion: 0.18
Nodes (8): 14008c8 story: US-3.9 Master List Management, 9425628 story: US-3.11 Data Integrity & Record Immutability, d7eaf50 story: US-4.0 HR Manager & Admin Login, RFC-4180, scriptPath, srcDir, tmpFile, downloadCsv()

### Community 25 - "Community 25"
Cohesion: 0.24
Nodes (7): 894d9af story: US-2.1 View Worker Information & Deployment Records, f0c84e1 story: US-2.2 View Worker Compliance Requirements, WorkerDashboardViewProps, useMarkNotificationRead(), useWorkerDashboard(), WORKER_DASHBOARD_QUERY_KEY, WorkerDashboardData

### Community 26 - "Community 26"
Cohesion: 0.25
Nodes (6): AuthController, CoeController, AuditAction, getRequestIp(), writeAuditLog(), logAudit()

### Community 27 - "Community 27"
Cohesion: 0.18
Nodes (10): appTsx, authApi, authController, authRoutes, authService, loginForm, roleMiddleware, root (+2 more)

### Community 28 - "Community 28"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (9): dashboard, deploymentRecords, hrController, root, srcDir, tmpFile, useHrRecords, workerRoutes (+1 more)

### Community 30 - "Community 30"
Cohesion: 0.20
Nodes (9): applicantBlocks, applicantService, auditUtil, auditWriteBlocks, hrController, root, srcDir, tmpFile (+1 more)

### Community 31 - "Community 31"
Cohesion: 0.33
Nodes (6): validateApplication(), validatePagibigNumber(), validatePhilhealthNumber(), validateSssNumber(), validateTinNumber(), ValidationError

### Community 32 - "Community 32"
Cohesion: 0.29
Nodes (5): CoePreviewModalProps, CoePreviewPaper(), formatDate(), useCoePreview(), useGenerateCoe()

### Community 33 - "Community 33"
Cohesion: 0.53
Nodes (5): authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), getAccessToken(), markNotificationRead()

### Community 34 - "Community 34"
Cohesion: 0.33
Nodes (2): 4700607 story: US-2.0 Deployed Worker Login Credentials, AuthService

### Community 35 - "Community 35"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 36 - "Community 36"
Cohesion: 0.67
Nodes (2): sb, tables

### Community 37 - "Community 37"
Cohesion: 0.67
Nodes (2): resolver, schema

## Knowledge Gaps
- **235 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+230 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 18`** (2 nodes): `sanitizeOrFilterValue()`, `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 28`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 34`** (2 nodes): `4700607 story: US-2.0 Deployed Worker Login Credentials`, `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 35`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 36`** (2 nodes): `sb`, `tables`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 37`** (2 nodes): `resolver`, `schema`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `WorkerService` connect `Community 18` to `Community 11`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Why does `supabase` connect `Community 14` to `Community 8`, `Community 2`, `Community 33`, `Community 22`, `Community 0`, `Community 26`, `Community 3`, `Community 21`, `Community 23`, `Community 34`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 28` to `Community 23`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _235 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.054987212276214836 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05357142857142857 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.07564102564102564 - nodes in this community are weakly interconnected._