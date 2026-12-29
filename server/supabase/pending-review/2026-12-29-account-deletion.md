# DRAFT (governed: personal-data deletion, schema, audit logging): make account deletion work

Status: **APPROVED by Gar for rollout on 2026-12-29, without a database backup. NOT APPLIED YET:** the Supabase confirmation
expired twice. Nothing is pushed or deployed, and no data was deleted.
SQL: `2026-12-29-account-deletion.sql`. Database test: `2026-12-29-account-deletion.test.sql`.
Server and client code: branch `agent/account-deletion`.

## Problem

The public `/data-deletion` page promises that TMJ deletes an account, its application and its documents. Today:

- **Applicants cannot be deleted.** Four tables reference `applicants` with ON DELETE RESTRICT, so the cascade stops as
  soon as an application has any of those rows.
- **Workers can be deleted by accident.** `employees` cascades from the profile. On 2026-12-29, 10 of the 12 live worker
  records had nothing stopping the Delete button in User Accounts from erasing them, with their contracts and government
  IDs. The PRD says worker records must not be hard-deleted.
- A refused deletion still loses the profile photo, because the photo is removed first.
- Application files in Backblaze B2 are never deleted.
- Correcting an application copies the applicant's old and new details into `logs`, where they outlive the account. The
  dashboard feed also sends them to HR Managers, who cannot open applications.

**Why RESTRICT was chosen:** migration `20261126102900` cites US-3.11, "no cascading hard deletes". That story protects
historical *worker* records from accidental loss. The rule is worth keeping, so this draft keeps all four, deletes the rows
on purpose in one guarded function, and adds the same rule where it was missing: from `employees` to `profiles`.

## Decided by Gar (2026-12-29)

1. **Hired workers:** block deletion. HR archives the worker and deactivates the login instead. Applicants without a worker
   record can be deleted, including Approved ones. TMJ still has to decide its retention rule; this draft claims no legal one.
2. **Audit copies:** redact, without the name. Log rows stay; personal values go.

## Also approved with the rollout (2026-12-29)

- Applying the SQL, and deploying the branch.
- **Worker records are protected everywhere.** `employees.profile_id` changes from CASCADE to RESTRICT, so the Supabase
  dashboard and older server code cannot erase a worker record either.
- **Browsers lose write access to `file_assets`.** HR Staff could insert and change these rows directly. With this feature,
  that would let them make the server delete any stored file, including a worker's. No page or server code uses that access.
- **Application corrections log field names only**, not old and new values (commits `424eb96` and `75d0cbd`). Staff record
  corrections already work this way since 2026-12-18. It conflicts with the PRD line on the Activity Logs page, which lists
  "before/after values", so that line needs an exception for applications. Without this change, new copies keep being made,
  but deletion still redacts them.
- **Dashboard history returns the employee number only** to every role (commit `2f37a46`). No screen used the rest. The Owner's
  feed can now also show the number when only the old values hold it.

## Deletion order

`delete_user_account(actor, target, ip, bucket)` runs steps 1 to 6 in one transaction, so a failure undoes all of them.

1. Check that the actor is active, has `users:manage` and is not deleting their own account.
2. Lock the profile and applications. A new upload, application or worker record for this person waits, then fails.
3. Refuse if a worker record exists, linked by profile or by application (`TM004`), or if the application holds a file from
   another person's folder (`TM006`), so a document attached to the wrong person is never destroyed.
4. Mark the files for deletion and blank their names: application documents in every version, uploads never submitted, and
   the photo. A file that a worker record uses is skipped.
5. Delete the four restricted tables, redact the logs, then delete the login. Its trigger removes the profile, and the
   application, personal information, stage history and notifications follow.
6. Write the audit row: who did it, when, the account id, role, application number and file count. For staff accounts it also
   keeps the name, as today.
7. After the commit, the server deletes each marked file from B2 and then its `file_assets` row. A failed file keeps its row
   and is retried on the next account deletion and on every server start. HR sees a message while any deleted account's file
   is still waiting. A server set up for a different or unknown bucket never counts a file as deleted.

Staff who recorded a contract extension still cannot be deleted (`extended_by` is RESTRICT, so the record keeps its author).
HR now gets a clear message to deactivate them instead.

## Audit redaction

Kept: actor, time, module, action, record ids, application number, role, status and the names of the changed fields.
Removed: every other value, including names, email, remarks and rejection reasons, and the IP address on rows the applicant
created. It is an allow-list, so a new log field is removed by default. Rows about other people are not touched, even when a
former staff member wrote them.

## What this does not cover

- **Rows moved to the wrong person.** HR Staff can already edit application rows directly through the database API. `TM006`
  catches a document, or an application with documents, moved onto the person being deleted. It does not catch a moved
  application without documents, or a document moved away from that person.
- **Former staff.** If someone's role was changed to Applicant before deletion, their name is not kept, so their old log
  entries no longer show who wrote them.
- **An HR decision made in the same moment.** Approving, rejecting or correcting an application writes its log row just after the
  change. If the deletion lands in between, that one row can keep a remark. HR should not review an application being deleted.
- **Supabase's own Auth log** (`auth.audit_log_entries`) can hold email addresses. It had no rows on 2026-12-29; check again
  before publishing the new wording. Supabase, Render and Backblaze also keep their own service logs.
- **Same person, two records.** An imported worker who also applied under a separate account is only recognised if
  `employees.applicant_id` links them, and no live row has that link. HR must search Worker Records by name first.
- **There are no automatic database backups.** The Supabase project is on the free plan, so a deletion cannot be undone. Any
  backup someone makes by hand keeps deleted people's data until that file is deleted.
- **B2** hides a deleted file at once and removes it after about one day (bucket rule in the PRD).
- **The two older files in Supabase storage belong to workers**, not applicants, so they stay.
- **Existing correction logs** of people who have not asked for deletion are not changed. One live row holds such details, and
  an HR Manager can still read them directly from the database API.
- **The last Agency Owner** can still be deleted by an HR Manager, although the PRD forbids it. That was already so.

## Rollout, after approval

1. No backup: Gar chose to apply without one, because the SQL changes no existing rows. Move the SQL to `migrations/` with a timestamp and apply it.
2. Deploy the server, then the client. The new server needs the migration first; until then deletion returns an error and
   changes nothing. Once the SQL is applied, the old server cannot erase a worker record.
3. Delete one invented applicant who has a document. Confirm the file is gone from B2 and the log row shows no name.
4. Update the wording below in the same task.

## Rollback

Deploy the previous server code, then run the ROLLBACK block at the end of the SQL file. Keep the worker protection and the
`file_assets` restriction unless they cause a problem; the old code works with both. The four applicant rules never changed. **Deleted accounts, files and redacted values cannot be restored.**

## Wording to publish only after rollout

`PolicyPage.tsx`, Data Deletion, "What happens to your data":

- "We delete your account, application and uploaded documents."
- "If you have a worker record with us, we keep it and turn off your login instead. We will tell you what we keep and why."
- "Activity records stay to show what was done. We remove your name and personal details from them."

The current text, "except records the law requires us to keep", should be checked with TMJ: no legal rule has been confirmed.

`docs/TMJ_Core_PRD.md`: the account-deletion story (4.6), worker-record protection, file cleanup, audit redaction, and the
Activity Logs exception above.

## How it was tested (2026-12-29)

- **Database:** all 29 repo migrations, this draft and the test file ran on a local, disposable PostgreSQL 17.5 (PGlite) with
  small stand-ins for Supabase's `auth`, `vault` and `storage` schemas. An applicant with documents was deleted; a worker, a
  worker linked only through an application, another applicant and staff history stayed intact. Each protection except the row
  locks was then removed from the draft in turn, and the test caught every removal.
- **Server and client:** 120 server tests and 174 client tests passed, both type checks passed and the client built. Files were
  tested with a stand-in for B2. `check-analytics-dashboard` fails, as it did before this branch. `check-master-list` and
  `check-id-card-pdf` need a `.env` and were not run.
- **Not tested:** the real Supabase project, real B2 deletion, the dialog in a browser, and two sessions at once (the test
  database has one connection, so the row locks were only reviewed).

To repeat the database test, use an empty test database with every migration applied, never the shared one. Run the draft SQL,
then the test file. It rolls itself back and prints "account deletion: all checks passed".
