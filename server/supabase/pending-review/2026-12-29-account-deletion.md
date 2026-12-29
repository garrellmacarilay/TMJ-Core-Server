# DRAFT (governed: personal-data deletion, schema, audit logging): make account deletion work

Status: **DRAFT, awaiting Gar's approval. Nothing is applied, pushed or deployed, and no data was deleted.**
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
historical *worker* records from accidental loss. The rule is worth keeping, so this draft keeps all four and deletes the
rows on purpose, in one guarded function.

## Decided by Gar (2026-12-29)

1. **Hired workers:** block deletion. HR archives the worker and deactivates the login instead. Applicants without a worker
   record can be deleted, including Approved ones. TMJ still has to decide its retention rule; this draft claims no legal one.
2. **Audit copies:** redact, without the name. Log rows stay; personal values go.

## Still to approve

- Applying the SQL, and deploying the branch.
- **Application corrections log field names only**, not old and new values (commits `424eb96` and `75d0cbd`). Staff record
  corrections already work this way since 2026-12-18. It conflicts with the PRD line on the Activity Logs page, which lists
  "before/after values", so that line needs an exception for applications. Without this change, new copies keep being made,
  but deletion still redacts them.
- **Dashboard history returns the employee number only** to every role (commit `2f37a46`). No screen used the rest.

## Deletion order

`delete_user_account(actor, target, ip)` runs steps 1 to 6 in one transaction, so a failure undoes all of them.

1. Check that the actor is active, has `users:manage` and is not deleting their own account.
2. Lock the profile and applications, so no upload or worker record can appear halfway.
3. Refuse if a worker record exists, linked by profile or by application (`TM004`).
4. Mark the files for deletion and blank their names: application documents in every version, uploads never submitted, and
   the photo. A file that a worker record uses is skipped.
5. Delete the four restricted tables, redact the logs, then delete the login. Its trigger removes the profile, and the
   application, personal information, stage history and notifications follow.
6. Write the audit row: who did it, when, the account id, role, application number and file count. For staff accounts it also
   keeps the name, as today.
7. After the commit, the server deletes each marked file from B2 and then its `file_assets` row. A failed file keeps its row
   and is retried on the next account deletion and on every server start. HR sees a message if any file is left.

Staff who recorded a contract extension still cannot be deleted (`extended_by` is RESTRICT, so the record keeps its author).
HR now gets a clear message to deactivate them instead.

## Audit redaction

Kept: actor, time, module, action, record ids, application number, role, status and the names of the changed fields.
Removed: every other value, including names, email, remarks and rejection reasons, and the IP address on rows the applicant
created. It is an allow-list, so a new log field is removed by default. Rows about other people are not touched.

## What this does not cover

- **Same person, two records.** An imported worker who also applied under a separate account is only recognised if
  `employees.applicant_id` links them, and no live row has that link. HR must search Worker Records by name first.
- **Database backups** keep deleted data until they expire. Check the Supabase plan's backup period before promising a time.
- **B2** hides a deleted file at once and removes it after about one day (bucket rule in the PRD).
- **The two older files in Supabase storage belong to workers**, not applicants, so they stay.
- **Existing correction logs** of people who have not asked for deletion are not changed. One live row holds such details, and
  an HR Manager can still read them directly from the database API.
- **The last Agency Owner** can still be deleted by an HR Manager, although the PRD forbids it. That was already so.

## Rollout, after approval

1. Take a database backup. Move the SQL to `migrations/` with a timestamp and apply it.
2. Deploy the server, then the client. The new server needs the migration first; until then deletion returns an error and
   changes nothing.
3. Delete one invented applicant who has a document. Confirm the file is gone from B2 and the log row shows no name.
4. Update the wording below in the same task.

## Rollback

Deploy the previous server code, then run the ROLLBACK block at the end of the SQL file. The four RESTRICT rules never
changed. **Deleted accounts, files and redacted values cannot be restored**, except from a database backup.

## Wording to publish only after rollout

`PolicyPage.tsx`, Data Deletion, "What happens to your data":

- "We delete your account, application and uploaded documents. Copies in our backups are removed when those backups expire."
- "If you have a worker record with us, we keep it and turn off your login instead. We will tell you what we keep and why."
- "Activity records stay to show what was done. We remove your name and personal details from them."

The current text, "except records the law requires us to keep", should be checked with TMJ: no legal rule has been confirmed.

`docs/TMJ_Core_PRD.md`: the account-deletion story (4.6), worker-record protection, file cleanup, audit redaction, and the
Activity Logs exception above.

## How it was tested (2026-12-29)

- **Database:** all 29 repo migrations, this draft and the test file ran on a local, disposable PostgreSQL 17.5 (PGlite) with
  small stand-ins for Supabase's `auth`, `vault` and `storage` schemas. An applicant with documents was deleted; a worker, a
  worker linked only through an application, another applicant and staff history stayed intact. Five deliberate breaks of the
  draft were each caught by the test.
- **Server and client:** see the commit checks on the branch. Files were tested with a stand-in for B2.
- **Not tested:** the real Supabase project, real B2 deletion, and the dialog in a browser.

To repeat the database test, use an empty test database with every migration applied, never the shared one. Run the draft SQL,
then the test file. It rolls itself back and prints "account deletion: all checks passed".
