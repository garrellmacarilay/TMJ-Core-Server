-- Government ID encryption, Phase 1 (additive). Applied to project TMJ_Core on 2026-12-02 after approval by Gar.
-- Phases 3-5 (encrypt trigger, backfill, revoke plaintext) are NOT applied; see .agent/decisions/PENDING-gov-id-encryption.sql.
-- Requires a Vault secret named gov_id_key (created manually, never committed).

create extension if not exists pgcrypto with schema extensions;

alter table public.government_identifiers
    add column if not exists sss_number_enc        bytea,
    add column if not exists philhealth_number_enc bytea,
    add column if not exists pagibig_number_enc    bytea,
    add column if not exists tin_number_enc        bytea;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.gov_id_key()
returns text
language sql
security definer
set search_path = ''
stable
as $$
    select decrypted_secret
    from vault.decrypted_secrets
    where name = 'gov_id_key'
    limit 1
$$;
revoke all on function private.gov_id_key() from public, anon, authenticated;

create or replace function private.gov_id_encrypt(p_plain text)
returns bytea
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_key text := private.gov_id_key();
begin
    if p_plain is null or btrim(p_plain) = '' then
        return null;
    end if;
    if v_key is null then
        raise exception 'Vault secret gov_id_key is not configured';
    end if;
    return extensions.pgp_sym_encrypt(btrim(p_plain), v_key, 'cipher-algo=aes256');
end;
$$;
revoke all on function private.gov_id_encrypt(text) from public, anon, authenticated;

create or replace function private.gov_id_decrypt(p_cipher bytea)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_key text := private.gov_id_key();
begin
    if p_cipher is null then
        return null;
    end if;
    if v_key is null then
        raise exception 'Vault secret gov_id_key is not configured';
    end if;
    return extensions.pgp_sym_decrypt(p_cipher, v_key);
end;
$$;
revoke all on function private.gov_id_decrypt(bytea) from public, anon, authenticated;

-- The ONLY supported way to read plaintext IDs. During the transition it falls
-- back to the legacy plaintext column, so Phase 2 can ship before Phase 3/4.
-- Callers: HR Staff, HR Manager, or the worker who owns the employee row.
create or replace function public.get_government_identifiers(p_employee_id uuid)
returns table (
    sss_number        text,
    philhealth_number text,
    pagibig_number    text,
    tin_number        text
)
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
    if not (
        public.current_user_has_role('HR Staff'::public.role_name)
        or public.current_user_has_role('HR Manager'::public.role_name)
        or exists (
            select 1
            from public.employees as e
            where e.id = p_employee_id
              and e.profile_id = (select auth.uid())
        )
    ) then
        raise exception 'Not authorized to read government identifiers'
            using errcode = '42501';
    end if;

    return query
    select
        coalesce(private.gov_id_decrypt(g.sss_number_enc),        g.sss_number),
        coalesce(private.gov_id_decrypt(g.philhealth_number_enc), g.philhealth_number),
        coalesce(private.gov_id_decrypt(g.pagibig_number_enc),    g.pagibig_number),
        coalesce(private.gov_id_decrypt(g.tin_number_enc),        g.tin_number)
    from public.government_identifiers as g
    where g.employee_id = p_employee_id;
end;
$$;
revoke all on function public.get_government_identifiers(uuid) from public, anon;
grant execute on function public.get_government_identifiers(uuid) to authenticated;
