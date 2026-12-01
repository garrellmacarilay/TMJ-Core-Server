# DRAFT (governed: RBAC / audit data access): Owner "Recent History Logs"

Status: **Proposal approved by Gar in chat 2026-12-01 and implemented** (`9844318`). Alternative not applied.

## Problem

The Owner dashboard's "Recent History Logs" panel always says "No HR activity recorded yet", and Reports
shows "Recent history entries 0", even when HR has just acted. The RLS policy `logs_select_operational_hr`
(TMJ-121) lets only HR Staff and HR Manager read `public.logs`. Its comment says the Owner "receives only
server-shaped summaries", but no such summary was ever built. So the Owner gets an empty list.

User Story 5.1 gives the Owner "the same KPI set as HR Manager/Admin", and the PRD lists history logs in that set.

## Proposal (recommended): server-shaped summary, no RLS change

In `getAnalyticsDashboard`, when the caller is the Owner (the route already authorizes Owner for analytics),
read the latest 20 Create/Update/Delete rows with the service role and return only:

- `created_at`, `module`, `action`, and the actor's name.
- The record identifier the HR view already shows in the feed (`employee_no`, if present in `new_values`).

Leave out `old_values`, `new_values` (beyond that one identifier), `ip_address`, and `profile_id`. The Owner
sees *that* HR did something and when, not the personal data that changed. HR roles keep their current
caller-token read.

## Alternative (not recommended)

Add Owner to `logs_select_operational_hr`. That exposes full before/after values and IP addresses, which is
more than the role needs under RA 10173 data-minimisation.

## Impact and rollback

- Server-only change plus a test; no migration. Roll back by reverting the commit.
- The Owner dashboard and Reports start showing entries; no other role changes.
