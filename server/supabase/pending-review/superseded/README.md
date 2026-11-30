# Superseded drafts — do not apply

Retired 2026-11-30 with Gar's approval. Both drafts predate TMJ-121 and are covered by
`migrations/20261126102643_tmj_121_public_table_rls.sql`, which drops and recreates every policy on
these tables:

| Draft | Intent | Covered by TMJ-121 |
|---|---|---|
| `00004_generated_documents_rls.sql` | Add HR policies to `generated_documents` (RLS on, no policies) | `generated_documents_select_own`, `_select_operational_hr`, `_insert_staff`, `_update_staff` |
| `00005_no_hard_delete_records.sql` | Remove DELETE from `employees`, `deployment`, `employee_requirements` | Grants are `SELECT, INSERT, UPDATE` only; no DELETE policy exists |

Applying either now would reintroduce the pre-TMJ-121 broad role policies. Kept for history only.
