-- Government ID encryption, Phase 3 (encrypt-on-write triggers) for government_identifiers and applicant_legal_information.
-- Applied to project TMJ_Core on 2026-12-02 after approval by Gar. Phases 4-5 (backfill, revoke plaintext) are NOT applied.
-- Note: a write of an empty string clears the stored ID (encrypt returns NULL); NULL means "unchanged".

create or replace function public.government_identifiers_encrypt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.sss_number is not null then
        new.sss_number_enc := private.gov_id_encrypt(new.sss_number);
        new.sss_number := null;
    end if;
    if new.philhealth_number is not null then
        new.philhealth_number_enc := private.gov_id_encrypt(new.philhealth_number);
        new.philhealth_number := null;
    end if;
    if new.pagibig_number is not null then
        new.pagibig_number_enc := private.gov_id_encrypt(new.pagibig_number);
        new.pagibig_number := null;
    end if;
    if new.tin_number is not null then
        new.tin_number_enc := private.gov_id_encrypt(new.tin_number);
        new.tin_number := null;
    end if;
    return new;
end;
$$;
revoke all on function public.government_identifiers_encrypt() from public, anon, authenticated;

create trigger government_identifiers_encrypt_biu
    before insert or update on public.government_identifiers
    for each row execute function public.government_identifiers_encrypt();

create or replace function public.applicant_legal_information_encrypt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.sss_number is not null then
        new.sss_number_enc := private.gov_id_encrypt(new.sss_number);
        new.sss_number := null;
    end if;
    if new.philhealth_number is not null then
        new.philhealth_number_enc := private.gov_id_encrypt(new.philhealth_number);
        new.philhealth_number := null;
    end if;
    if new.pagibig_number is not null then
        new.pagibig_number_enc := private.gov_id_encrypt(new.pagibig_number);
        new.pagibig_number := null;
    end if;
    if new.tin_number is not null then
        new.tin_number_enc := private.gov_id_encrypt(new.tin_number);
        new.tin_number := null;
    end if;
    return new;
end;
$$;
revoke all on function public.applicant_legal_information_encrypt() from public, anon, authenticated;

create trigger applicant_legal_information_encrypt_biu
    before insert or update on public.applicant_legal_information
    for each row execute function public.applicant_legal_information_encrypt();
