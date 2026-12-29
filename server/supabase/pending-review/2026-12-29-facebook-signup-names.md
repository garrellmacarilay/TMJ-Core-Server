# DRAFT (governed: authentication / signup profile creation): use the Facebook name at signup

Status: **DRAFT, awaiting Gar's approval. Not applied.** SQL: `2026-12-29-facebook-signup-names.sql`.
The name-splitting expressions gave the expected result for all 13 cases below on PostgreSQL 17.12 (read-only
`SELECT`, 2026-12-29). The function itself has not been run yet (see How to test).

## Problem

`public.handle_new_user()` (TMJ-121, `20261126103526`) reads only `first_name`, `middle_name` and `last_name`
from the signup metadata. Facebook signups supply `full_name` and `name` instead, so every new Facebook user
gets the profile name "Applicant User".

The applicant cannot fix it: Full Name in the application form is read-only, and the Applicant role lacks
`account:self`, which `PATCH /api/auth/me` requires. The form then submits "Applicant User" as the name.

## Proposal

Replace the function with the same definition plus one fallback, used only when `first_name` and `last_name`
are both missing or blank:

- Take `full_name`, or `name` if that is blank, and collapse whitespace.
- The last word is `last_name`; everything before it is `first_name`.
- A single word is `first_name`, and `last_name` stays "User". No name at all stays "Applicant User".
- Cut each derived value to 100 characters, the column limit, so a long name cannot make signup fail.

## Impact

- New signups only. Existing "Applicant User" profiles are not backfilled.
- Email signup is unchanged: its `first_name` / `last_name` always win.
- No table, RLS or role change. The role is still always Applicant, and `facebook_id` handling is unchanged.
- No new personal data is collected: the name is already in the auth metadata (RA 10173).
- On approval, move the SQL to `migrations/` and update the signup entry in `docs/TMJ_Core_PRD.md`.

## Risks

- **The split is a guess.** "Juan dela Cruz" becomes "Juan dela" / "Cruz". HR Staff can correct it in application
  review; the applicant cannot. Letting applicants edit their name in the form is a separate decision for Gar.
- A Facebook name may not be the person's legal name, so HR should check it against the submitted documents.
- This function runs on every signup, so an error in it would block signups. Run the check below first.

## Rollback

Re-run `server/supabase/migrations/20261126103526_tmj_121_handle_new_user_hardening.sql`. Names already saved stay.

## How to test

1. In an empty, disposable PostgreSQL 15+ database (never the shared one), run this setup, then the draft SQL:

```sql
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TYPE public.role_name AS ENUM ('Applicant', 'Owner');
CREATE TABLE public.roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name public.role_name);
INSERT INTO public.roles (name) VALUES ('Applicant'), ('Owner');
CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), raw_user_meta_data jsonb);
CREATE TABLE public.profiles (id uuid PRIMARY KEY, role_id uuid NOT NULL, first_name varchar(100) NOT NULL,
  middle_name varchar(100), last_name varchar(100) NOT NULL, facebook_id varchar(255) UNIQUE);
```

2. Then run the check. It raises an error on the first wrong result:

```sql
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
DO $$
DECLARE c record; p record; uid uuid;
BEGIN
  FOR c IN SELECT * FROM (VALUES
    ('{"first_name":"Ana","last_name":"Reyes","full_name":"Wrong Name"}'::jsonb, 'Ana', 'Reyes'),
    ('{"first_name":"Ana","full_name":"Wrong Name"}', 'Ana', 'User'),
    ('{"last_name":"Reyes","full_name":"Wrong Name"}', 'Applicant', 'Reyes'),
    ('{"full_name":"Maria Santos","role":"Owner"}', 'Maria', 'Santos'),
    ('{"full_name":" ","name":"Maria Santos"}', 'Maria', 'Santos'),
    ('{"full_name":"Juan dela Cruz"}', 'Juan dela', 'Cruz'),
    ('{"full_name":"Cher"}', 'Cher', 'User'),
    ('{"full_name":"  Maria \t  Santos  "}', 'Maria', 'Santos'),
    ('{"full_name":"   "}', 'Applicant', 'User'),
    ('{}', 'Applicant', 'User'),
    (NULL, 'Applicant', 'User'),
    (jsonb_build_object('full_name', repeat('x', 160)), repeat('x', 100), 'User'),
    (jsonb_build_object('full_name', repeat('x', 160) || ' ' || repeat('y', 160)), repeat('x', 100), repeat('y', 100))
  ) AS t(meta, first_name, last_name) LOOP
    INSERT INTO auth.users (raw_user_meta_data) VALUES (c.meta) RETURNING id INTO uid;
    SELECT pr.first_name, pr.last_name, r.name::text AS role INTO p
      FROM public.profiles pr JOIN public.roles r ON r.id = pr.role_id WHERE pr.id = uid;
    IF (p.first_name, p.last_name, p.role) IS DISTINCT FROM (c.first_name, c.last_name, 'Applicant') THEN
      RAISE EXCEPTION 'FAIL %: got % / % / %', c.meta, p.first_name, p.last_name, p.role;
    END IF;
  END LOOP;
  RAISE NOTICE 'all cases passed';
END $$;
```

3. After approval and applying: sign up once by email and once with a new Facebook account, and confirm both names.
