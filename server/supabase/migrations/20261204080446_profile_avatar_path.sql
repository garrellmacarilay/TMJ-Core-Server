-- Profile photos: where a user's photo lives in the private Backblaze B2 bucket.
-- Applied to project TMJ_Core on 2026-12-04 after approval by Gar (item 7, "Approve as designed").
-- Only the server (service role) writes this column: `authenticated` has column-level UPDATE on a short list of
-- name columns and this column is not on it, so a signed-in user cannot point their row at someone else's file.
-- The CHECK also makes the database itself refuse any path outside the row's own folder.
-- Rollback: alter table public.profiles drop constraint profiles_avatar_path_own_folder; alter table public.profiles drop column avatar_path;
alter table public.profiles add column if not exists avatar_path text;

alter table public.profiles add constraint profiles_avatar_path_own_folder
  check (avatar_path is null or (avatar_path like 'avatars/' || id::text || '/%' and avatar_path not like '%..%' and avatar_path not like '%//%'));
