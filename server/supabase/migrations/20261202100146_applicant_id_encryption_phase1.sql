-- Applicant ID encryption, Phase 1 (additive). Applied to project TMJ_Core on 2026-12-02 after approval by Gar.
-- Same pattern as 20261202090428_gov_id_encryption_phase1.sql (reuses private.gov_id_decrypt and the Vault key gov_id_key).
-- Phases 3-5 (encrypt trigger, backfill, revoke plaintext) are NOT applied; see .agent/decisions/PENDING-gov-id-encryption.sql.

alter table public.applicant_legal_information
    add column if not exists sss_number_enc        bytea,
    add column if not exists philhealth_number_enc bytea,
    add column if not exists pagibig_number_enc    bytea,
    add column if not exists tin_number_enc        bytea;

-- Only supported read path for applicant IDs once encrypted. Falls back to the
-- legacy plaintext column during the transition. Same audience as the existing
-- RLS: HR Staff, or the applicant who owns the row.
create or replace function public.get_applicant_legal_information(p_applicant_id uuid)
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
        or exists (
            select 1
            from public.applicants as a
            where a.id = p_applicant_id
              and a.profile_id = (select auth.uid())
        )
    ) then
        raise exception 'Not authorized to read applicant identifiers'
            using errcode = '42501';
    end if;

    return query
    select
        coalesce(private.gov_id_decrypt(l.sss_number_enc),        l.sss_number),
        coalesce(private.gov_id_decrypt(l.philhealth_number_enc), l.philhealth_number),
        coalesce(private.gov_id_decrypt(l.pagibig_number_enc),    l.pagibig_number),
        coalesce(private.gov_id_decrypt(l.tin_number_enc),        l.tin_number)
    from public.applicant_legal_information as l
    where l.applicant_id = p_applicant_id;
end;
$$;
revoke all on function public.get_applicant_legal_information(uuid) from public, anon;
grant execute on function public.get_applicant_legal_information(uuid) to authenticated;
