# AGENTS.md — TMJ Core DCTS

## 1. Project Context

TMJ Core is a capstone project for TMJ Manpower Services: a web-based Deployment and Compliance Tracking System (DCTS).

The system covers:
- Online recruitment and applicant tracking
- Role-based access control (RBAC)
- Worker deployment monitoring
- Document lifecycle management
- Philippine government compliance tracking, including SSS, PhilHealth, Pag-IBIG, and relevant DMW/POEA requirements
- Analytics dashboards
- Generated documents, including Trainee ID, Regular ID, Dispatch Slip, Dispatch Form, and Certificate of Employment

### User roles

The system has five roles, each with distinct permissions enforced through RBAC:
- Applicant
- Deployed Worker
- HR Staff
- HR Manager/Admin
- Agency Owner

### Demo / Test Accounts

Seeded demo credentials for testing and agent verification:

| Role | Email | Password |
|---|---|---|
| Agency Owner | `owner@tmj-demo.com` | `OwnerDemo@2026` |
| HR Manager/Admin | `admin@tmj-demo.com` | `AdminDemo@2026` |
| HR Staff | `staff@tmj-demo.com` | `StaffDemo@2026` |
| Deployed Worker | `worker@tmj-demo.com` | `WorkerDemo@2026` |

### Technology stack

- Frontend: React, Vite, TypeScript
- Backend: Node.js, Express
- Database and authentication: Supabase (PostgreSQL, Auth, Realtime)
- File storage: Backblaze B2
- Deployment: Vercel

Applicants submit their information through the Online Application Portal, a multi-step form with document uploads.

## 2. Instruction and Reference Files

Before making significant changes, inspect the relevant project instructions and documentation:
- `rules/ORCHESTRATION.md` — shared task state, assignment flow, and review gates
- `rules/TASKS.md` — task IDs, dependencies, and parallelization rules
- `rules/DEFINITION_OF_DONE.md` — completion checklist
- `rules/08-agent-governance.md` — continuous-operation and approval workflow
- `TESTING.md` — available local verification commands and limitations
- `docs/TMJ_Core_PRD.md` — Product Requirements Document
- `docs/TMJ_System_Feature_List.md` — system feature breakdown
- `docs/User_Stories_TMJ.md` — user stories and acceptance criteria

If any referenced file is missing, report that fact. Do not invent its contents.

## 3. Operating Principles

1. **Understand before editing.** Inspect the relevant code, existing patterns, tests, and documentation before changing files.
2. **Keep changes focused.** Implement only what the requested task requires. Avoid unrelated refactors, formatting churn, or opportunistic changes.
3. **Preserve existing behavior.** Do not remove or alter existing functionality unless the task or an approved requirement calls for it.
4. **Do not guess about requirements.** If acceptance criteria conflict, are ambiguous, or do not cover a consequential behavior, explain the uncertainty and ask for clarification when needed.
5. **Report honestly.** Never claim tests, builds, migrations, deployments, or manual checks passed unless they were actually run and passed.
6. **Respect repository conventions.** Follow established naming, folder structure, error handling, and coding patterns unless a change is explicitly required.
7. **Do not expose secrets.** Never print, commit, or place credentials, access tokens, private keys, or production secrets in source code, logs, documentation, or commits.
8. **Keep the PRD synchronized.** Every approved product change must update `docs/TMJ_Core_PRD.md` in the same task so the documented role boundaries, behavior, and scope remain authoritative.

## 4. Governed Changes and Approval

Treat changes to the following as governed changes:
- Database schemas, migrations, triggers, and Row Level Security (RLS) policies
- Authentication, authorization, RBAC, or role permissions
- Compliance rules, compliance status calculations, and government-benefit workflows
- Personal-data collection, retention, access, sharing, or deletion
- DMW/POEA-related licensing or regulatory behavior
- Document generation or official document contents where correctness has compliance implications
- Standing product decisions or documented unresolved issues

For a governed change:
1. Review the relevant requirements, task entry, and current implementation.
2. Draft the proposed change and identify its impact, assumptions, and risks.
3. Clearly flag that human approval is required.
4. Do not apply, merge, or silently decide the governed change until approval is explicit.
5. After approval, implement the agreed scope, test it, and document the outcome.

Do not silently resolve standing issues, even if a solution seems obvious. Continue work on unrelated parts when safe, and clearly identify any blocked portion.

## 5. Non-Negotiable Product and Compliance Guardrails

- **Do not reintroduce OCR-based applicant data capture.** OCR has been removed. Applicant intake must use the Online Application Portal and its multi-step form with document upload.
- Treat RBAC as a security boundary, not merely a UI concern. Enforce authorization on the server and through appropriate database policies; hiding a button is not access control.
- Protect personal information in line with the project's obligations under the Philippine Data Privacy Act of 2012 (RA 10173).
- Treat applicable DMW/POEA licensing and government-benefit compliance requirements as core system concerns. Do not weaken these requirements for convenience.
- Do not assume that uploaded documents are valid or compliant solely because a file exists. Follow the approved validation and compliance rules.
- Do not invent legal requirements or claim regulatory compliance without evidence in the project requirements or a verified source. Flag uncertainty for review.
- Never bypass authorization, validation, auditability, or data-protection controls to make a test or feature work.

## 6. Known Open Issues — Do Not Resolve Silently

These issues are explicitly unresolved and require confirmation before deciding their intended behavior:
- User Stories 3.7 and 3.8 are duplicated or mislabeled and have near-identical acceptance criteria.

When a task touches one of these issues, explain the conflict and ask for a decision. Do not choose an interpretation silently.

### Resolved issues

The outdated OCR-era wording in User Story 3.4 has been resolved. Its wording should describe the Online Application Portal end to end. See `rules/TASKS.md` entry `TMJ-035` for the project's record of this decision.

`compliance_status` design (TMJ-060) was decided by Gar on 2026-12-04: it is computed in the database on read from requirement status and expiry date. Do not add a stored column or a trigger for it without a new approval. See `rules/TASKS.md` entry `TMJ-060`.

Facebook login scope (TMJ-011) was decided by Gar on 2026-12-29: Facebook login is for Applicants and Deployed Workers only. HR Staff, HR Manager/Admin and Agency Owner use email and password. Blocking Facebook for those three roles in code is a separate governed change. See `rules/TASKS.md` entry `TMJ-011`.

## 7. Architecture and Coding Conventions

- Database column names: `snake_case`.
- API design: RESTful routes consistent with the existing server structure.
- API errors: use the existing consistent error response shape; inspect current patterns before adding or changing one.
- Keep business logic in the appropriate layer and avoid duplicating it across routes, components, and database logic.
- Keep role-specific access decisions explicit and enforce them at the appropriate server/database boundaries.
- Reuse existing components, utilities, types, validation schemas, and service patterns where appropriate.
- Validate and normalize untrusted input at system boundaries.
- Handle loading, empty, success, and error states in user-facing flows where applicable.
- Add or update tests for changed behavior when the project has an established testing setup.
- Do not add dependencies, change framework versions, or introduce new architectural patterns without a clear need. Explain material trade-offs.
- Do not edit generated files or lockfiles manually when the package manager can safely update them.

## 8. Ownership and Review

Each significant change should have a clear functional owner. The project identifies these agent responsibilities in `.claude/agents/`:

| Responsibility | Scope |
|---|---|
| `orchestrator` | Sequences work and coordinates review; does not implement features directly |
| `db-schema` | Supabase schema, migrations, and RLS policies |
| `api-builder` | Express routes and backend business logic |
| `compliance-engine` | SSS, PhilHealth, Pag-IBIG, DMW logic, and `compliance_status` |
| `frontend-builder` | React UI and role-specific dashboards |
| `docgen` | Generated document templates |
| `reviewer` | Final quality assurance before merge |

These are documented responsibilities; do not assume a named subagent is available unless the current tool supports it. If subagents are unavailable, follow the same ownership boundaries yourself.

Route completed feature work through the project's reviewer/QA gate before considering it complete. If the reviewer workflow or its instructions are missing, report the limitation and perform the available checks without claiming that the formal review occurred.

## 9. Task Coordination

For tasks governed by `ORCHESTRATION.md` or `TASKS.md`:
- Follow their task IDs, dependencies, assignment flow, and review gates.
- Check for dependent or blocking tasks before implementation.
- Keep task status and handoff notes accurate when the project workflow calls for them.
- Do not create duplicate task IDs or silently change another task's scope.
- Do not mark a task complete until its applicable Definition of Done is satisfied.

Do not create or rewrite coordination files unless the task requires it or the workflow authorizes it.

## 10. Testing and Definition of Done

Before reporting a task as complete:

1. Review the diff and confirm changes are limited to the intended scope.
2. Run relevant tests, type checks, linting, and build commands that are available and appropriate.
3. Check for security regressions, especially RBAC, RLS, personal data, authentication, and input validation when relevant.
4. Update tests and documentation where required.
5. Confirm no unresolved governed decision was silently made.
6. Complete the project's reviewer/QA gate, if available and required.
7. Report what changed, what checks were run, their actual results, and any remaining risks or blockers.

If a check cannot be run, state why. Do not substitute an assumption for a test result.

## 11. Git and Micro-Commit Rules

- Use **micro-commits**: commit each independently meaningful module or focused change separately.
- **Every new function or modal created must be committed immediately with its own micro-commit.** Do not batch multiple new functions or modals into a single commit. Each function or modal is its own atomic commit.
- Do not combine unrelated frontend and backend changes into one commit when they belong to separate repositories.
- Frontend changes must be committed from the `client/` repository.
- Backend changes must be committed from the `server/` repository.
- Before committing, inspect `git status` and the diff. Stage only files belonging to the intended change; never accidentally include unrelated user changes, secrets, generated artifacts, or local configuration.
- Do not rewrite, amend, reset, or force-push existing history unless explicitly requested and approved.
- Do not commit until the relevant checks have been run, or clearly report why they could not be run.
- Never claim a commit was created unless the Git command succeeded.

### Function and Modal Micro-Commit Rule

Whenever a new **function** or **modal** is created (or an existing one is significantly refactored):

1. Complete the function or modal implementation.
2. Stage only the files directly related to that function or modal.
3. Immediately create a micro-commit before moving on to the next function or modal.
4. Use a descriptive commit message that names what was created:

| Change type | Example commit message |
|---|---|
| New utility function | `feat(server/utils): add calculateComplianceScore function` |
| New React modal | `feat(client/workers): add DeployWorkerModal component` |
| New API route handler | `feat(server/api): add getApplicantById handler` |
| New form submit handler | `feat(client/auth): add handleLoginSubmit function` |
| New DB query function | `feat(server/db): add fetchPendingDocuments query` |
| Refactored function | `refactor(client/compliance): simplify checkExpiry function` |

> **Do not proceed to the next function or modal until the current one has been committed.**
> If two functions are tightly coupled and cannot be tested or used independently, they may share one commit — but this is the exception, not the rule.

### Commit message format

Use:

`type(scope): imperative, concise description`

Common types:
- `feat` — new functionality
- `fix` — bug fix
- `refactor` — code restructuring without intended behavior change
- `test` — tests
- `docs` — documentation
- `style` — formatting or style-only changes
- `perf` — performance improvement
- `build` — build system or dependency changes
- `ci` — CI configuration
- `chore` — maintenance

Use the relevant repository/module as the scope. Examples:
- `feat(client/auth): add login modal`
- `fix(server/api): resolve route validation bug`
- `test(server/compliance): cover renewal status rules`
- `docs(project): clarify application portal flow`

Do not create empty commits. If a change spans multiple independently versioned repositories, create the appropriate commit in each repository, with a message scoped to that repository's change.

## 12. Communication Style

When reporting progress or results:
- Be concise, specific, and transparent.
- State assumptions and blockers explicitly.
- For consequential decisions, summarize the options and ask for approval rather than making an unapproved choice.
- Distinguish implemented work from proposed work.
- Include files changed, checks run, test outcomes, and commit hashes when applicable.
