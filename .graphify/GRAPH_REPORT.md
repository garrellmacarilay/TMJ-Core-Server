# Graph Report - .  (2026-10-16)

## Corpus Check
- 106 files · ~53,899 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 478 nodes · 827 edges · 25 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 323 · MODIFIES: 129 · imports: 101 · imports_from: 72 · ON_BRANCH: 40 · PARENT_OF: 39 · calls: 38 · references: 32 · method: 24 · reads_from: 13 · triggers: 6 · inherits: 5 · re_exports: 5


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 106 · Candidates: 271
- Excluded: 14 untracked · 9295 ignored · 2 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `275156f`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `supabase` - 19 edges
2. `public.profiles` - 14 edges
3. `public.submit_application()` - 12 edges
4. `cn()` - 11 edges
5. `ApplicantService` - 11 edges
6. `WorkerService` - 11 edges
7. `public.employees` - 10 edges
8. `authHeaders()` - 9 edges
9. `authHeaders()` - 8 edges
10. `public.applicant_documents` - 6 edges

## Surprising Connections (you probably didn't know these)
- `036206e story: US-1.1 Applicant Records and Document Submission` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 9 → community 1_
- `036206e story: US-1.1 Applicant Records and Document Submission` --PARENT_OF--> `b780fd2 story: US-1.0 Applicant Signup & Authentication`  [EXTRACTED]
  git → git  _Bridges community 9 → community 4_
- `06dad73 refactor(style): map arbitrary landing layout and spacing tokens to theme variables` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 2 → community 1_
- `275156f story: US-3.1 HR Staff Deployment Records CRUD` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 3 → community 1_
- `4700607 story: US-2.0 Deployed Worker Login Credentials` --ON_BRANCH--> `main`  [EXTRACTED]
  git → git  _Bridges community 0 → community 1_

## Communities

### Community 9 - "Community 9"
Cohesion: 0.11
Nodes (10): sb, sb, sb, sb, sb, sb, sb, sb (+2 more)

### Community 18 - "Community 18"
Cohesion: 0.40
Nodes (4): http, https, MODEL_MAPPINGS, server

### Community 23 - "Community 23"
Cohesion: 0.67
Nodes (2): sb, tables

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (15): sb, sb, sb, sb, sb, sb, sb, sb (+7 more)

### Community 24 - "Community 24"
Cohesion: 0.67
Nodes (2): schema, resolver

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (36): View, HR_ROLES, getAccessToken(), authHeaders(), FetchDashboardResult, fetchWorkerDashboard(), markNotificationRead(), useRole() (+28 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (42): ProvidersProps, Providers(), queryClient, router, ThemeProvider(), distribution, renewals, history (+34 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (25): CardProps, Theme, ThemeContextType, ThemeContext, useTheme(), cn(), LoginFormProps, serviceIcons (+17 more)

### Community 16 - "Community 16"
Cohesion: 0.32
Nodes (4): WORKER_DASHBOARD_QUERY_KEY, useWorkerDashboard(), useMarkNotificationRead(), WorkerDashboardViewProps

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (47): EmployeeRecord, PersonalInformation, GovernmentIdentifiers, EducationalBackground, EmploymentHistory, Deployment, EmployeeRequirement, WorkerNotification (+39 more)

### Community 6 - "Community 6"
Cohesion: 0.10
Nodes (19): RecordStatus, ComplianceStatus, ViewState, DeploymentRecordsProps, RecordFormModalProps, HR_RECORDS_QUERY_KEY, HR_RECORD_QUERY_KEY, HR_REFERENCE_QUERY_KEY (+11 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (22): getAccessToken(), authHeaders(), ApplicantProfile, fetchMyProfile(), SubmitApplicationRequest, SubmitApplicationResponse, submitApplication(), UploadFileResult (+14 more)

### Community 8 - "Community 8"
Cohesion: 0.16
Nodes (18): getAccessToken(), authHeaders(), HrProfileSummary, HrRequirementSummary, HrDeploymentRecord, HrDeploymentRecordWithRequirements, HrRequirementStatus, AuditLogRow (+10 more)

### Community 14 - "Community 14"
Cohesion: 0.28
Nodes (6): ApplicantController, sendSuccess(), sendError(), submitApplicationSchema, updateApplicationSchema, applicationDecisionSchema

### Community 20 - "Community 20"
Cohesion: 0.50
Nodes (3): applicantRouter, controller, hrRoles

### Community 12 - "Community 12"
Cohesion: 0.31
Nodes (1): ApplicantService

### Community 21 - "Community 21"
Cohesion: 0.50
Nodes (1): AuthService

### Community 17 - "Community 17"
Cohesion: 0.36
Nodes (5): HrController, AuditAction, getRequestIp(), writeAuditLog(), logAudit()

### Community 19 - "Community 19"
Cohesion: 0.40
Nodes (4): workerRouter, controller, hrController, hrRoles

### Community 13 - "Community 13"
Cohesion: 0.31
Nodes (1): WorkerService

### Community 22 - "Community 22"
Cohesion: 0.67
Nodes (2): AppError, toAppError()

### Community 15 - "Community 15"
Cohesion: 0.33
Nodes (6): validateSssNumber(), validatePhilhealthNumber(), validatePagibigNumber(), validateTinNumber(), ValidationError, validateApplication()

### Community 11 - "Community 11"
Cohesion: 0.14
Nodes (13): educationLevelSchema, categorySchema, personalInformationSchema, legalInformationSchema, educationalBackgroundSchema, employmentHistorySchema, documentSchema, SubmitApplicationInput (+5 more)

### Community 5 - "Community 5"
Cohesion: 0.16
Nodes (24): public.roles, public.profiles, auth.users, public.categories, public.requirements, public.client_companies, public.positions, public.personal_information (+16 more)

### Community 10 - "Community 10"
Cohesion: 0.23
Nodes (18): public.applicant_documents, public.applicants, public.requirements, public.file_assets, public.applicant_legal_information, public.applicant_educational_background, public.applicant_employment_history, trg_applicant_documents_updated_at (+10 more)

## Knowledge Gaps
- **150 isolated node(s):** `sb`, `http`, `https`, `MODEL_MAPPINGS`, `server` (+145 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 23`** (2 nodes): `sb`, `tables`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 24`** (2 nodes): `schema`, `resolver`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 12`** (1 nodes): `ApplicantService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 21`** (1 nodes): `AuthService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 13`** (1 nodes): `WorkerService`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 22`** (2 nodes): `AppError`, `toAppError()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `Community 0` to `Community 7`, `Community 8`, `Community 2`, `Community 17`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Why does `ApplicantService` connect `Community 12` to `Community 0`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Why does `WorkerService` connect `Community 13` to `Community 3`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **What connects `sb`, `http`, `https` to the rest of the system?**
  _150 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 9` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Should `Community 4` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05649717514124294 - nodes in this community are weakly interconnected._