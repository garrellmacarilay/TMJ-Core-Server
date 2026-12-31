# TMJ Core — Product Requirements Document

**Web-Based Deployment and Compliance Tracking System (DCTS)**
Prepared for TMJ Manpower Services
La Verdad Christian College — BSIS Capstone Project, Group 11

**Document Owner:** Garrell Macarilay
**Contributors:** Jamela Fernandez, Romar Samson, Aaron Matthew Tulalian

## 1. Problem Statement

TMJ Manpower Services currently manages applicant intake, deployed-worker records, and government compliance documentation (SSS, PhilHealth, Pag-IBIG, and related DMW/POEA-adjacent requirements) through manual encoding and fragmented paper/spreadsheet records. HR Staff spend a disproportionate share of their time re-keying applicant data, manually drafting IDs, Certificates of Employment, and dispatch documents, and cross-checking compliance status by hand across individual worker files.

This manual approach creates three compounding problems: (1) slow and error-prone applicant-to-deployment processing, (2) compliance risk that surfaces only after a document has already lapsed rather than before, and (3) no real-time visibility for HR Manager/Admin or the Agency Owner into headcount, factory distribution, or contract-renewal exposure across the agency. Without a centralized, role-aware system, growth in applicant volume or client-factory count directly increases HR administrative overhead and the likelihood of a missed compliance deadline.

TMJ Core is the web-based platform that addresses this by centralizing applicant, worker, and compliance data behind role-based access for five stakeholder groups — Applicant, Deployed Worker, HR Staff, HR Manager/Admin, and Agency Owner — and by automating the document-generation and compliance-monitoring work currently done by hand.

## 2. Goals

- **Centralize records:** Establish a single system of record for applicant profiles, worker deployment records, and compliance documents, replacing spreadsheet- and paper-based tracking.
- **Automate document generation:** Auto-populate Trainee ID, Regular ID, Certificate of Employment, Dispatch Form, and Dispatch Slip from validated record data, with a preview step before printing or saving, cutting manual drafting time per document.
- **Surface compliance proactively:** Give Deployed Workers, HR Staff, and HR Manager/Admin an always-current view of completed vs. missing requirements and expiring/expired documents, so gaps are caught before a contract or clearance lapses.
- **Provide real-time analytics:** Give HR Manager/Admin and the Agency Owner a live dashboard (headcount, active factories, urgent alerts, churn/retention trends, upcoming renewals) in place of manually compiled reports.
- **Enforce role-based access control:** Ensure each of the five roles can see and act on only the data and functions defined for it, protecting sensitive personal and government-ID data and satisfying RA 10173 (Data Privacy Act) expectations for access control and auditability.

## 3. Non-Goals (Out of Scope for TMJ Core v1)

- **OCR-based document data extraction:** Removed. Applicant data capture uses direct entry through the multi-step Online Application Portal with document uploads, as recorded in `AGENTS.md` and `rules/TASKS.md` (TMJ-035).
- **External notification delivery (email/SMS):** v1 notifications are in-dashboard only. An external notification channel is listed as a Recommended Addition (B3) and is a candidate for a later phase, not core.
- **Direct integration with government agency portals:** Automated submission to SSS, PhilHealth, Pag-IBIG, or DMW/POEA online systems is out of scope; TMJ Core tracks and displays compliance status internally. Listed as a future API/integration layer (B6).
- **Payroll processing:** TMJ Core tracks deployment and compliance, not compensation. Payroll remains a separate, unintegrated process for this version.
- **Two-factor authentication and forced password resets:** Not required by the source User Stories' login acceptance criteria; listed as a Recommended Addition (B1) for a hardened future release given the sensitivity of the data involved.

## 4. Scope Summary

TMJ Core follows a three-tier architecture: a React + Vite + TypeScript presentation layer, a Node.js + Express application layer exposing RESTful APIs, and a Supabase-backed data layer (Auth, PostgreSQL, Realtime) with Backblaze B2 for document storage. The system is organized into five functional modules, each tracing directly to a set of User Stories.

| Module | Covers | Traced User Stories |
|---|---|---|
| Application Intake & Validation | Applicant signup, online application form, document upload and validation, HR Staff review/approve/reject | 1.0, 1.1, 1.4, 3.4 |
| Deployment Records Management | HR Staff / HR Manager CRUD on worker records, search, multi-criteria filtering, Master Lists | 3.1, 3.2, 3.9, 4.1, 4.3 |
| Document Generation | Trainee/Regular ID templates, Certificate of Employment, Dispatch Form, Dispatch Slip | 3.5, 3.6, 3.7, 3.8 |
| Compliance & Notification | Compliance checklist, in-dashboard alerts for missing/expiring documents, auto status updates | 2.2, 2.3, 3.3, 4.2, 4.4 |
| Analytics Dashboard | Headcount, active factories, urgent alerts, factory drill-down, history logs, churn/retention, renewals | 4.5, 5.1 |

### Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite + TypeScript |
| Backend | Node.js + Express |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth (email/password for all roles; Facebook OAuth for Applicant and Deployed Worker only) |
| Realtime | Supabase Realtime |
| Document/File Storage | Backblaze B2 Cloud Storage |
| Forms & Validation | React Hook Form + Zod |
| Tables | TanStack Table |
| Charts | Recharts |
| PDF Generation | pdf-lib, @react-pdf/renderer |
| Printing | Browser print to a 58 mm thermal receipt printer for dispatch slips (approved by Gar, 2026-12-09; QZ Tray remains an option if silent printing is later required) |
| Deployment | Vercel (target platform per `AGENTS.md`; deployment configuration requires separate approval) |

Backblaze B2 document buckets are private. Development and production use separate buckets, and all uploads/downloads pass through authorized server endpoints that issue short-lived signed URLs. Existing Supabase Storage objects remain read-only during migration and are not deleted without a separate, verified purge approval.

Backblaze B2 storage configuration (development bucket `TMJCore`, region `us-east-005`):

- **Access:** The bucket is private and server-side encryption is enabled. The server uses an application key limited to this bucket with read/write access; the master key is not used by the application. Signed download URLs expire after 60–900 seconds (default 300), and unsigned requests are rejected.
- **Accepted uploads:** PDF, JPEG, and PNG, up to 10 MB per file.
- **Deletion:** The bucket lifecycle is "keep only the last version," so deleting a document in the system removes it from B2 after Backblaze's short purge delay (about one day) instead of retaining prior versions indefinitely. This supports RA 10173 deletion and retention obligations.
- **CORS:** Only the local development origin (`http://localhost:5173`) is allowed. The production origin must be added when the production bucket and Vercel deployment are approved. The `B2_*` environment variables must also be set in Vercel at that time.

Government ID encryption (SSS, PhilHealth, Pag-IBIG, TIN; approved 2026-12-02):

- **Scope:** Employee IDs (`government_identifiers`) and applicant IDs (`applicant_legal_information`) are encrypted at rest in the database (AES-256 via `pgcrypto`). A database trigger encrypts every write, so the application intake, HR corrections, and any future import are covered without separate code. The encryption key is stored in Supabase Vault (secret `gov_id_key`), never in source code or migrations.
- **Who can read decrypted values:** Employee IDs — HR Staff, HR Manager/Admin, and the worker for their own record. Applicant IDs — HR Staff and the applicant for their own application. Agency Owner has no access. The server reads IDs only through authorized database functions (`get_government_identifiers`, `get_applicant_legal_information`); direct table reads no longer return plaintext.
- **Auditability and display:** Audit log entries and previews show only the last four characters of an ID, never the full value.
- **Write behavior:** A null value means "unchanged"; an empty value clears the stored ID.
- **Operational requirements:** The Vault key must be backed up outside the database; losing it makes every encrypted ID unrecoverable. Key rotation is not yet defined. Supabase lists Vault as "public alpha," so its status should be confirmed before production use.
- **Status:** Encryption on write is active in the development database. Signed-in users can no longer read the ID columns (plaintext or encrypted) directly from either table, so the decrypting functions are the only read path (applied 2026-12-04). There were no existing rows to encrypt, so no backfill was needed. Dropping the now-unused plaintext columns remains a later step that needs separate approval.

## 5. User Roles

| Role | Login Method | Interface | Key Capabilities |
|---|---|---|---|
| Applicant | Email/password or Facebook | Mobile-first | Submit online application, profile, and required documents; track own application status and read personal notifications |
| Deployed Worker | Email/password or Facebook | Mobile-first | Worker Dashboard; own contract, compliance and document views; notifications; My Account |
| HR Staff | Email/password (issued) | Web (desktop) | Dashboard; Worker Records; Applicants; worker details; ID/COE/Dispatch document generation; client and position master lists |
| HR Manager / Admin | Email/password (issued) | Web (desktop) | Analytics Dashboard; Deployment Records and archive management; advanced filtering; Factories (deletion and deletion approval); User Accounts; Reports; Contract Renewals drill-down |
| Agency Owner | Email/password (issued) | Web (desktop) and mobile-first | Read-only Dashboard and Reports; Contract Renewals dashboard drill-down |

### 5.1 Role-Owned View Catalog

Approved on 2026-11-25 and superseded in part by the approved TMJ-121 master plan on 2026-11-26. `P` means a full page and `M` means a modal or popover. Contract Renewals is now a shared dashboard drill-down for Agency Owner, HR Manager/Admin, and HR Staff. It is not an additional Agency Owner navigation destination.

Global authenticated views by role

| View | Type | Roles |
|---|---|---|
| Notifications | M | Applicant, Deployed Worker, HR Staff, HR Manager/Admin, Agency Owner |
| Profile Menu | M | Deployed Worker, HR Staff, HR Manager/Admin, Agency Owner |
| My Account | P | Deployed Worker, HR Staff, HR Manager/Admin, Agency Owner |

All five signed-in roles can open Notifications (Figma node `10:2873`). The bell sits directly below the last page link for each role in the desktop sidebar and mobile drawer. The collapsed sidebar retains the icon and unread indicator. Applicants use the bell in the application form and status headers. The compact popover opens below the bell and shifts upward on short screens to keep the list visible. It measures up to 420px wide and 480px high and includes filters, a scrollable list and Mark all as read. Each recipient can list and mark only their own notifications through `notifications:self`, enforced by the server and recipient-based row-level security. Notification creation remains limited to active recipients in the workflow's intended audience. Application decisions go only to Applicants.

The Profile Menu for every authenticated non-Applicant role follows Figma node `10:4812`. It displays the authenticated user's name and email with the approved profile illustration, provides an **Account** action that opens that role's My Account page, and provides a **Log out** action that uses the existing authenticated sign-out flow. The Applicant experience remains excluded from this shared portal menu.

| Role | Owned pages and child views |
|---|---|
| Agency Owner | Dashboard (P) → read-only Contract Renewals (P) via Urgent Alerts or Upcoming Renewals → View All. Reports (P) |
| HR Manager/Admin | Dashboard (P) → Contract Renewals (P); Deployment Records (P) → Archived Workers (P), Restore Worker (M), Filter Records (M), Delete Confirmation (M), Extend Contract (M), Row Action (M), Add Record (M), Edit Record (M), Client Factory (M), Position Dropdown Menu (M); Factories (P) → Approve, Reject or Delete Factory (M); User Accounts (P) → Add User (M), Edit User (M); Reports (P) |
| Deployed Worker | Dashboard (P) → Contract History (M), View Document (M), Re-upload Document (M) |
| HR Staff | Dashboard (P) → Contract Renewals (P); Records / Worker Records (P) → Add Record (P), Edit Record (P), Client Factories (P) → Client Workers (P), Request or Cancel Factory Deletion (M), Import Excel (M), Worker Details / Worker Profile (P) → Generate Certificate of Employment (M), Generate Dispatch Slip (M), Generate ID Template (M), Dispatch Form (P), Master List of Positions (P); Applicants (P) → Approve Applicant (M), Reject Applicant (M), Applicant Review (P) → View All Documents (M), View Document (M), Reject Document (M) |
| Applicant | Application Form Step 1 (P); Application Form Step 2 (P) → Upload Document (M), disabled Upload Document state (M); Review & Submit disabled/enabled states (P) → Applicant confirmation (M), Submission Confirmation (M); Applicant Portal (P) |

Ownership rules:
- HR Manager/Admin does not own Applicant Review; the applicant-review API is HR Staff-only.
- Agency Owner does not own Deployment Records or User Accounts; Owner access is read-only Dashboard, Reports, the shared Contract Renewals drill-down, and the global non-Applicant account surfaces.
- Worker-record “Delete Confirmation” means archive/soft deletion. Historical worker records must not be hard-deleted.
- Client-factory deletion is also soft deletion and needs HR Manager/Admin approval (TMJ-123). HR Staff can only request it.
- Restore Worker, Extend Contract, Worker Re-upload, and the distinct Dispatch Form workflow are approved under TMJ-121. Each mutation requires server-side role/ownership validation and an audit record.
- HR Manager/Admin may assign every role, including Agency Owner, but cannot change their own role, remove the last active Agency Owner or HR Manager, or bypass the audited server-side account workflow.
- Production views show truthful loading, empty, and error states. Synthetic records must never replace a failed authorized data request.

## 6. User Stories by Persona

The stories below are representative of each persona's core needs. Full acceptance criteria for all 30+ stories are maintained in the User Stories reference document and are traceable to the modules in Section 4.

### 6.1 Applicant
- As an applicant, I want to sign up using my email or Facebook account so that I can manage my application and access the system. (1.0)
- As an applicant, I want to submit my online application, required documents, and personal profile so that I can complete my application without a physical office visit. (1.1)
- As an applicant, I want to use my phone as my primary access so that I can manage my application via a mobile-first interface. (1.4)

### 6.2 Deployed Worker
- As a deployed worker, I want to log in with the email and password provided to me so that I can access my own records securely. (2.0)
- As a deployed worker, I want to view my records and current deployment status (trainee/regular) so that I know where I stand. (2.1)
- As a deployed worker, I want to check my compliance requirements so that I can complete missing documents before they become a problem. (2.2)
- As a deployed worker, I want to receive notifications about missing or expiring documents so that I can stay updated and act in time. (2.3)
- As a deployed worker, I want to view my assigned factory so that I am informed of my current work location. (2.5)

### 6.3 HR Staff
- As an HR Staff member, I want to create, read, update, and delete deployment records so that worker requirement progress can be monitored efficiently, with every action logged. (3.1)
- As an HR Staff member, I want to search employee records by name, ID, or status so that I can reduce the time spent finding information. (3.2)
- As an HR Staff member, I want to review a submitted application and approve or reject it so that employee data is accurately recorded before deployment. (3.4)
- As an HR Staff member, I want to auto-generate Trainee/Regular ID templates, Certificates of Employment, Dispatch Forms, and Dispatch Slips from validated data, with a preview step, so that documents are prepared faster and with fewer manual errors. (3.5–3.8)
- As an HR Staff member, I want a centralized Master List of Employees and of Clients/Factories so that I can organize deployment records efficiently. (3.9)
- As an HR Staff member, I want to update rather than delete historical records, and move inactive records to an archive view, so that data integrity is preserved for audit purposes. (3.11, 3.12)

### 6.4 HR Manager / Admin
- As an HR Manager/Admin, I want to manage deployment records and filter them by multiple simultaneous criteria (deployment status, compliance status, company/factory) with a reset option. (4.1, 4.3)
- As an HR Manager/Admin, I want to monitor compliance across all workers, with automatic status updates and expired-document highlighting, so that incomplete documents are identified immediately. (4.2)
- As an HR Manager/Admin, I want to receive and retain alerts for documents nearing expiration until the issue is resolved, so that compliance risks are not missed. (4.4)
- As an HR Manager/Admin, I want an analytics dashboard (headcount, active factories, urgent alerts, factory drill-down, recent history logs, churn/retention trends, upcoming renewals) so that I can manage the agency proactively rather than reactively. (4.5)
- As an HR Manager/Admin, I want to create, edit, deactivate, and delete user accounts with role-based permissions, with every action logged, so that system access stays properly controlled. (4.6, 4.10)
  - User Accounts shows labeled icon buttons for Edit and Deactivate on active accounts, Reactivate on inactive or suspended accounts, and Delete on both. Deactivate and Delete retain their confirmation dialogs and self-account restrictions.
- As an HR Manager/Admin, I want a dedicated activity-logs page and an HR Staff performance dashboard so that I can maintain oversight of staff actions. (4.7, 4.9)
- As an HR Manager/Admin, I want to review and extend upcoming contract renewals so that expiring deployments are handled before their end date.

### 6.5 Agency Owner
- As the Agency Owner, I want a read-only executive analytics dashboard with the same KPI set as HR Manager/Admin so that I can monitor deployment activity and compliance status at a glance, from desktop or mobile. (5.1)
  - Recent history for the Owner is a server-built summary (time, module, action, actor name, record number). The Owner does not read the audit log directly and never sees changed values, IP addresses, or profile IDs (approved 2026-12-01).
- As the Agency Owner, I want to see client-factory relationships and worker distribution so that I can assess the health of each client account. (5.2)
- As the Agency Owner, I want read-only Reports and a Contract Renewals drill-down shared with authorized HR roles while operational records and user administration remain unavailable to my role.

## 7. Requirements

### 7.1 Must-Have (P0) — Core v1 Scope

These requirements map to the Priority Features (Part A of the Feature List) and are the minimum viable version of TMJ Core; the system does not solve the core problem without them.

**Authentication & Access**
- Email/password login for all five roles; Facebook authentication additionally available to Applicant and Deployed Worker only.
- Role-based dashboards so each role sees only the screens and actions defined for it.
- HR Staff can open Edit Record from a worker’s Records menu (Figma 10:7182). The page uses Dispatch Form source data for personal, family, emergency contact and government identifier corrections. Staff can correct existing linked education and employment rows, but cannot create or remove application history here. Missing histories remain read-only. The latest deployment stays editable. Save Changes commits the corrections and audit entry together. The audit identifies the actor, worker and changed fields without copying sensitive personal or government ID values. Future Dispatch Forms use the corrected data. Signatures remain on paper, and printing remains a separate audited action. Cancel and Back return to the Records list without saving. HR Manager/Admin retains the deployment-only modal.
- HR Staff Dashboard (Figma 10:6446) shows active workers, active client factories, urgent alerts and upcoming renewals above the recent Audit Trail. Urgent Alerts expands the existing compliance details. Upcoming Renewals opens Contract Renewals. The executive charts remain on the HR Manager and Agency Owner dashboards.
- Role/permission tables (TMJ-020): `roles`, `permissions` and `role_permissions` hold the approved permission matrix (19 permissions, 37 role/permission pairs, including `workers:import` for HR Staff only; the Deployed Worker is stored as role `Employee`). They are readable by signed-in users and changeable only by migration. Database policies check `current_user_has_permission(key)`; a test keeps the server's `permissions.ts` matrix and the migration seed identical. The matrix itself is unchanged from the TMJ-121 decision. Every applicant and worker API route is now guarded by `requirePermission` (TMJ-021 to 025), which also rejects deactivated profiles; the applicant self-service routes (`/applicants/me`, `/me/documents`, `/upload`, `/submit-application`) are Applicant-only. Database row-level policies now check permissions too: 53 policies on 23 tables moved from role names to `current_user_has_permission` with identical access (verified role by role). Three permissions were added for this: `workers:view` (HR Staff, HR Manager, Owner: read worker, deployment and catalog records), `audit:view` (HR Staff, HR Manager: read audit logs) and `workers:details` (HR Staff only: edit worker personal details, government IDs, education, employment history and files). The matrix now holds 17 permissions and 34 role/permission pairs.
- Profile photos (Deployed Worker, HR Staff, HR Manager, Agency Owner; approved 2026-12-04): on My Account a user can upload, change or remove their own photo. JPG, PNG or WebP only, up to 2 MB; the server checks the actual file signature, not the file name or declared type. The photo is stored in the private Backblaze B2 bucket under `avatars/<profile id>/` and is shown only to its owner (sidebar, profile menu, My Account) through short-lived signed links; no one else can view it, and HR roles cannot see workers' photos. The path is kept in a new `profiles.avatar_path` column that signed-in users cannot write directly (only the server does, and the database refuses any path outside the row's own folder). Replacing or removing a photo deletes the old file, deleting the account deletes the photo, and each change is audit-logged without the image or its path. It uses the existing `account:self` permission, so no role changes. Without a photo, a default avatar is shown.
- Installable app (PWA; all roles, 2026-12-04): the web app can be installed to a phone or desktop home screen and opens as a standalone app (manifest, app icons including a maskable icon, brand theme colour). A service worker caches only public static files (the app shell assets, public images and icons) and shows a friendly offline page when a page is opened without a connection; it never caches API responses, anything sent with sign-in credentials, Supabase or Backblaze responses, or documents, so worker records and personal data are never stored for offline use (RA 10173). A small banner tells the user when the connection drops. The service worker is registered in production builds only. No server, database or permission change.
- Import Excel (HR Staff only; approved 2026-12-04, permission `workers:import`; HR Manager, Agency Owner, Deployed Worker and Applicant cannot import): on Records, HR Staff can bulk-add or update workers from an .xlsx file (up to 5 MB and 1,000 rows). A template can be downloaded (Employee No, First/Middle/Last Name, Client Factory, Position, Department, Status, Date Hired, Contract Start, Contract End, SSS, PhilHealth, Pag-IBIG, TIN). The user first checks the file, which lists every row with a problem and saves nothing, then imports it; a file is applied completely or not at all. A row whose Employee No already exists updates that worker (a blank cell leaves the stored value unchanged; nothing is cleared or deleted); archived workers are reported as errors and must be restored first. New workers get a profile with the Deployed Worker role but no login (the profile no longer has to be linked to a login; deleting a login still deletes its profile), and the active employee requirements are added to them. Government ID numbers use the existing format rules (SSS 9-10 digits, PhilHealth 12, Pag-IBIG 12, TIN 9 digits, a dash, 3 digits), are stored encrypted, and never appear in previews, errors or audit rows. The file itself is never stored: the audit log keeps only the file name, its SHA-256 and the counts, plus one entry per worker created or changed. Imported workers without a login are not listed in User Accounts. Email is not part of the file in this version.
- Archived workers (HR Staff): the Deployment Records page now has an Archived action in More record tools for HR Staff that opens the existing Archived Workers page, where archived workers can be viewed and restored. HR Staff and HR Manager both already hold the `workers:archive` and `workers:manage` permissions, so the server and database are unchanged; only the page gate in the app was widened from HR Manager to both roles.
- Factory deletion with approval (TMJ-123, Stories 2.5 and 3.14; approved by Gar 2026-12-29; database migration applied the same day): HR Staff press Delete on a factory (Records → View Client Factory, which opens on the factories; the buttons stay in view on tablet and desktop), and a popup asks for a reason and confirms that this only sends a request; they can cancel the request. HR Manager/Admin approves or rejects it on the new Factories page, or deletes a factory directly with a reason; the menu shows the number of pending requests. Deleting hides the factory from lists, dropdowns and Excel import, while past worker records keep its name, and the name can be reused. A factory with a deployment that is not Ended cannot be deleted, and no worker can be assigned to a deleted factory. Every step is audited under the acting account. The new permission `catalog:approve` belongs to HR Manager/Admin only and brings the matrix to 19 permissions and 37 role/permission pairs; the database also stops HR Staff from writing the deletion fields directly. There is no restore button. Adding a factory still needs no approval, although Stories 2.5 and 3.14 also ask for it: open decision.
- On Worker Records, HR Staff see ten workers per page, with factory, deployment status and compliance alongside each worker. Staff can search by name or employee number, enter Regular or Trainee to search by employment type, and apply the existing filters. More record tools also contains Import Excel. Narrow screens show the same fields and actions in stacked rows.
- The ID and Certificate of Employment dialogs show the selected worker’s details. Preview expands the document in place. Save & Print requests the existing audited PDF and opens it for saving or printing, with a download fallback. The ID type follows the worker’s record. Dispatch Slip: Print Slip first records the issuance in the audit trail (`POST /api/employees/:id/dispatch-slip`, `documents:generate`), then opens the browser print dialog with a 58 mm slip (48 mm printable width) laid out like TMJ's paper Dispatch Slip: the agency header (T.M.J. Manpower Services, 60 Bagbaguin Rd, Meycauayan, 3020 Bulacan, Tel. (02) 407-8486), the title, then Company Name, Address, Manager, Employee Name, Position and Date on underlines, and the dispatcher's printed name over a Dispatcher's Signature line; nothing prints if logging fails. The company name, address and manager come from the worker's client factory record, returned by the same audited request after the log is written. A missing value prints as a blank line to fill in by hand. Worker ID, compliance status, deployment status and the "Verified by TMJ" note are not printed (Gar, 2026-12-11). Dispatch Form (US-3.7): the Records table's Form button opens a preview of the legal-size form in the layout of TMJ's paper personal data sheet (`GET /api/employees/:id/dispatch-form`, `documents:generate`, not logged). Print Form first records the generation in the audit trail (`POST` on the same path), then opens the browser print dialog; nothing prints if logging fails. The form is made for legal paper but takes the paper size chosen in the dialog, filling its width with 0.5 in margins, and fits on one page of legal or letter paper. Personal information and government IDs come from the worker's record; education and employment history come from the worker's Online Application. Missing values print as blank lines to fill in by hand, and the 2x2 photo box is left for a pasted photo.
- Application corrections (HR Staff): when HR corrects an application during review, HR Staff can add a legal-information row and add or remove education and employment rows, not only edit them (applied 2026-12-04, `applications:review`; HR Manager, Owner and the applicant cannot). Previously adding failed and removing failed silently. The server now reports a failed removal instead of ignoring it.
- Compliance status in the database (TMJ-060, applied 2026-12-04): the compliance rules now also exist in the database as `derive_compliance` and a per-employee view, `employee_compliance` (counts of verified, submitted, missing, expired and expiring-soon documents, plus the Compliant / Pending / At Risk / Failed status). Nothing is stored, so the status is always current. The rules are identical to the server's, verified over every combination of up to three documents. "Today" is the Manila calendar date. Existing access rules apply: HR Staff, HR Manager and Owner see all workers, a worker sees only their own, an applicant sees none. A worker with no requirement rows currently reads Compliant, as in the server; whether that label should change is still open. The server's worker list, compliance overview and analytics urgent-alert count now read this view, so the rules live in one place; the 14-30 day critical-expiry alerts still read document rows because they list individual documents. The compliance filter on the worker list now filters the whole list before paginating, so every page is full and the count is the true size of the filtered list (it previously filtered only within the current page). Up to 5,000 workers are scanned for a filtered list; beyond that the request fails with a message to narrow the search instead of returning a partial result.
- Deactivated accounts: `current_user_has_permission` only grants access to profiles whose status is Active, so an Inactive or Suspended HR Staff, HR Manager or Owner is cut off at the database immediately, not when their token expires. This restores the behaviour the role-name policies had before the permission rewrite.
- Database hardening: `rls_auto_enable()` (the function behind the `ensure_rls` trigger that turns on row-level security for every new public table) is no longer executable by `anon`, `authenticated` or `service_role`. The trigger still runs; only direct calls through the API are closed.
- Duplicate-account prevention and email/password-strength validation at signup.
- Applicant signup screen (US 1.0, 2026-12-11): the landing page's Sign Up and Join Our Network buttons open `/signup` (first name, last name, email, password, confirm password; 8 or more characters with letters and numbers). It calls Supabase Auth sign-up with a verification-email link back to the site and sends only names; the existing `handle_new_user` trigger (TMJ-121) gives every new account the Applicant role. The reply is the same whether or not the email already has an account (RA 10173). This screen has no Facebook button; an Applicant can create an account with Login with Facebook on `/login`. Supabase Auth settings (Gar, 2026-12-11): "Confirm email" stays on, which the verification email and the identical reply both depend on; the password policy is 8 or more characters with letters and digits, enforced by Supabase Auth and mirrored by the signup, password-change and HR create-account forms and the server's account-creation validation.
- Public landing page (2026-12-11): the landing, login and signup screens have their own URLs (`/`, `/login`, `/signup`), so the browser's Back button returns to the landing page; login and signup also show a Back to home link. Each service card's Learn More expands, in place, the service description Gar approved on 2026-12-11. The pre-employment FAQ lists the Applicant requirements the system seeds. The contact map is an interactive Google Map pinned on TMJ's business listing at 60 Bagbaguin Rd, Meycauayan, 3020 Bulacan, the address shown in the contact list.
- Clear error messaging on invalid login credentials.
- Public policy pages (2026-12-29): `/privacy`, `/terms` and `/data-deletion` open without login and are linked in the landing page footer; Meta asks for these links before the Facebook app can be published. Decided by Gar on 2026-12-29: contact is the office phone and address (no email), the HR Manager handles privacy requests, no fixed retention period is set yet, and deletion requests are handled by hand after an identity check, with no promised reply time.
- Failed login redirects (2026-12-29): when Facebook login or an email link fails and returns to the site, the login screen opens with a plain message (cancelled, no email shared by Facebook, email not confirmed, expired link, or did not finish). The text is always one of the site's own messages, never text taken from the link.
- Idle session timeout for all five roles: 15 minutes without activity signs the user out, with a 1-minute warning that only "Stay signed in" dismisses. Expiry is evaluated from the clock, so a sleeping device signs out on wake. Idle expiry and "Sign out" both clear cached records (RA 10173). "Remember me" keeps the session across browser restarts; otherwise it ends when the browser closes. Token lifetime is still a Supabase dashboard setting.
- Password reset ("forgot password"): the login screen sends a Supabase reset link by email and replies identically whether or not the address has an account, so registered emails cannot be discovered. The link opens a set-new-password screen (minimum 8 characters with letters and digits). Requires the production origin in Supabase's redirect allowlist and custom SMTP before go-live.

**Applicant & Deployed Worker Experience**
- Online Application Portal covering Personal, Legal, Educational, and Employment History information, plus document upload across Educational, Government, Legal, and Other Requirements categories.
- Mobile-first, fully functional interface for Applicant and Deployed Worker roles.
- Deployed Worker self-service view of records, deployment status, and compliance checklist, scoped to the worker's own data only.
- Assigned factory (2.5): the worker sees only the name of the client factory on their own current deployment. Other client-factory fields (manager, address, contact) stay HR-only; workers have no direct read access to `client_companies` (approved 2026-12-01).
- In-dashboard notifications for missing and expiring/expired documents.

**HR Staff Tools**
- Create, read, update, and archive deployment records, with every mutation attributed to the acting HR Staff user in an audit trail.
- Worker search by name, ID, or status with instant results and an explicit "no records found" state.
- Application review workflow with Approve/Reject actions and a recorded validation outcome.
- Auto-generation, with preview, of: Trainee ID, Regular ID, Certificate of Employment, Dispatch Form, and Dispatch Slip from validated record data; each generation event logged.
- Dispatch Slip output is a receipt-printer slip. The printer on hand is 58 mm (T58W/T58H, 203 dpi), so the slip prints at 58 mm via browser print (approved by Gar, 2026-12-09), superseding the earlier 80 mm PDF wording. Dispatch Form is a separate legal-size (8.5 x 14 inch) document printed through the browser print dialog, which can also save it as a PDF; it also fits one letter-size page.
- Master List views for Employees and for Clients/Factories, with filter, sort, and search.
- Update-only record editing (no hard delete) plus a separate, read-only archive view for inactive records.

**HR Manager / Admin Tools**
- Deployment Records management and archive access, plus multi-criteria filtering with a reset option.
- Compliance monitoring with automatic status recalculation and expired-document highlighting.
- Persistent compliance alerts that remain active until the underlying issue is resolved.
- User account management (create, edit, deactivate, delete) with role assignment and a logged audit trail.
- Activity Logs page capturing account name, records changed, before/after values, time, and date.
- Reports page using authorized analytics. Applicant Review and HR Staff document-generation/master-list pages are not HR Manager-owned views.
- Contract Renewals drill-down shared with HR Staff and Agency Owner; renewal mutations remain limited to the operational HR roles authorized by the server permission matrix.

**Analytics Dashboard (HR Manager/Admin and Agency Owner)**
- Total Active Headcount and Total Active Factory count.
- Urgent Alerts counter for critical compliance expirations within the next month.
- Client/Factory distribution view (pie chart or drill-down).
- Recent History Logs (filtered view of recent HR Staff CRUD actions).
- Churn/Retention Trends (multi-month line graph).
- Upcoming Renewals list (contracts expiring within 30–60 days).
- Agency Owner Dashboard and Reports are read-only and reuse authorized analytics.
- Agency Owner and HR Manager/Admin Reports support client filtering and Generate PDF through the browser print dialog. CSV export is unavailable on both Reports pages.
- Deployment Summary shows worker counts for up to eight client companies. With no client filter and at least one row, Total counts active deployed workers once across the agency, including clients outside the displayed list.
- The full Contract Renewals drill-down is available to Agency Owner, HR Manager/Admin, and HR Staff. Agency Owner access is read-only; renewal mutations are authorized separately for operational HR roles.

### 7.2 Nice-to-Have (P1) — Fast Follows

These significantly improve the experience but the core workflow functions without them; drawn from the Feature List's Recommended Additions (Part B).

- Document versioning — retain prior versions when a document is re-uploaded or renewed.
- File type/size validation on document upload (PDF/JPG/PNG, size limits).
- Data validation rules for government ID number formats (SSS/PhilHealth/Pag-IBIG) and duplicate-worker detection.
- Person-name validation (SCRUM-28, 2026-12-19): every server endpoint that writes a profile first, middle or last name (My Account, HR account create/edit, application submit, application review correction, HR Staff record correction, Excel worker import) accepts only letters, spaces, periods, apostrophes and hyphens, and returns 400 (or a row error for the import) otherwise. The applicant signup form applies the same rule in the browser; signup itself goes straight to Supabase Auth, so names from Facebook login are checked only when the application is submitted, and an applicant with a refused name is told to ask TMJ to correct it. The rule lives in the API, not in the database.
- Escalation rules — auto-escalate an unresolved compliance alert to HR Manager after a configurable number of days.
- Export to Excel/PDF for worker lists, compliance reports, and analytics views.
- Printable compliance checklist per worker for physical filing alongside government submissions.
- System configuration panel for managing dropdown values (departments, positions, client/factory names) without code changes.

### 7.3 Future Considerations (P2) — Explicitly Deferred

Out of scope for TMJ Core v1 but documented so early architectural decisions do not foreclose them later.

- Two-factor authentication for HR Manager/Admin accounts, given their access to sensitive personal and government-ID data.
- Formal data-retention/consent tracking under RA 10173. (Government ID numbers are now encrypted at rest — see Technology Stack in §4; scanned ID files rely on Backblaze B2 server-side encryption.)
- API/integration layer to SSS, PhilHealth, Pag-IBIG, or DMW/POEA online portals, and to a payroll system.
- Configurable notification channels (in-app + email) and per-role notification preferences.
- Custom or scheduled reports (e.g., an auto-generated weekly compliance summary).
- Multi-language (English/Filipino) support for the worker-facing portal.
- Backup and disaster-recovery plan and a system-administrator error log separate from the business audit trail.

## 8. Success Metrics

As a capstone deliverable, TMJ Core's success is measured first through system evaluation and defense criteria, and second through indicators that would matter if the agency adopted it operationally.

**Leading Indicators (evaluated at demo / defense and pilot testing)**
- Overall system usability/evaluation rating from testers, targeting a benchmark comparable to the 4.28/5 overall and 4.37/5 usability scores reported for comparable web-based manpower systems in the Related Literature review.
- Average time to generate an ID, COE, or dispatch document through the system versus the manual baseline (target: under one minute per document, down from several minutes of manual drafting).
- Percentage of test applications submitted through the Online Application Portal without requiring HR Staff manual correction.
- Search and filter response time for worker records (target: near-instant, per User Story 3.2's acceptance criteria).

**Lagging Indicators (if piloted operationally by TMJ)**
- Reduction in compliance documents that lapse before detection, compared to the prior manual-tracking baseline.
- Reduction in HR Staff hours spent per week on manual encoding and document drafting.
- Adoption rate of the Deployed Worker self-service portal, measured by the share of workers who check their compliance checklist within 7 days of receiving a missing-document alert.

## 9. Open Questions

The following are unresolved as of this draft and should be closed out before the corresponding module is finalized.

| Question | Owner |
|---|---|
| A duplicate DOI was flagged in the RRL references (Chapter 2) — which citation is the correct, published source, and does the reference list need correction before the defense? | Group 11 (academic paper) |

Resolved requirements: User Story 3.4 describes review of applicant-entered information and uploaded documents from the Online Application Portal; OCR is removed (TMJ-035). On 2026-11-26, Gar confirmed that User Story 3.7 is a distinct legal-size Dispatch Form and User Story 3.8 is a distinct 80 mm Dispatch Slip. On 2026-12-11, Gar decided the Dispatch Slip's printed fields: it follows TMJ's paper Dispatch Slip, which is User Story 3.8's last field set (Company Name, Address, Manager, Employee Name, Position, Date, Dispatcher Signature), not its first (Employee ID, Status, Deployment, Factory HR Manager, "Verified by TMJ"). The same day Gar set the agency address, on the website and on printed documents, to 60 Bagbaguin Rd, Meycauayan, 3020 Bulacan (TMJ's Google business listing), replacing the earlier 057 Bagbaguin. On 2026-12-04, Gar decided how `compliance_status` is kept current (TMJ-060): it is computed in the database on read, from each requirement's status and expiry date, with no stored column and no trigger. It is therefore always current, including documents that lapse as time passes, and lists, filters and analytics will share one set of rules. A stored column can be reconsidered later only if performance requires it, and would need separate approval. On 2026-12-29, Gar decided the Facebook login scope (TMJ-011): Applicants and Deployed Workers only; the other three roles use email and password. New Facebook accounts always start as Applicant, but the system does not yet block Facebook login for the other three roles; that needs a separate approval. The remaining open questions above remain unresolved.

## 10. Timeline Considerations

The system build is scoped across roughly 13 phases and an estimated 774 hours, spanning environment setup through deployment, with the Document Generation Module (Trainee ID, Regular ID, Dispatch Slip, Dispatch Form, and Certificate of Employment as PDFs) as one of the more detailed sub-phases given its five distinct output formats.

- **Hard deadline:** the capstone defense date drives the overall schedule; the database schema, architecture document, and Chapter 2 (RRL and Related Systems) are already complete inputs to this PRD.
- **Dependency:** Document Generation (Section 7.1) depends on the Application Intake & Validation module and the finalized schema, since ID/COE/dispatch templates are populated from validated applicant and worker records.
- **Dependency:** the Analytics Dashboard depends on Deployment Records Management and Compliance & Notification being functional first, since its KPIs (headcount, churn, renewals) are derived from those records.
- **Suggested phasing:** ship the P0 (Must-Have) scope in Section 7.1 as TMJ Core v1 for the defense; treat Section 7.2 (Nice-to-Have) items as a fast-follow backlog if development time remains, and hold Section 7.3 (Future Considerations) for a post-graduation, operational version of the system.

---
*TMJ Manpower Services · Deployment and Compliance Tracking System · Group 11*
