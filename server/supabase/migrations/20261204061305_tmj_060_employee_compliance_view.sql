-- TMJ-060: compliance_status is computed in the database on read (decided by Gar 2026-12-04). No stored column, no trigger.
-- Applied to project TMJ_Core on 2026-12-04 after approval by Gar.
-- derive_compliance() is the single copy of the rules from worker.service.ts (summarizeRequirements + deriveComplianceBadge).
-- Verified identical to those functions over 65,641 enumerated cases (md5 697555d0dc101a5df5b130b9362e1e7d, "today" = 2026-12-04).
-- Behaviour kept on purpose: a Verified/Submitted document with a passed expiry counts twice; missing is floored at 0;
-- every employee_requirements row counts; an employee with no rows is Compliant.
-- "Today" is the Manila calendar date. employee_compliance is security_invoker, so existing RLS applies.
-- Rollback: drop view public.employee_compliance; drop function public.derive_compliance(public.requirement_status[], date[], date);

create or replace function public.derive_compliance(
  p_statuses    public.requirement_status[],
  p_expirations date[],
  p_today       date
)
returns table (
  total          int,
  verified       int,
  submitted      int,
  missing        int,
  expired        int,
  expiring_soon  int,
  compliance_status text
)
language sql
immutable
parallel safe
set search_path = ''
as $$
  with r as (select s, e from unnest(p_statuses, p_expirations) as t(s, e)),
  a as (
    select count(*)::int as total,
           (count(*) filter (where s = 'Verified'))::int as verified,
           (count(*) filter (where s = 'Submitted'))::int as submitted,
           (count(*) filter (where s = 'Expired') + count(*) filter (where s <> 'Expired' and e < p_today))::int as expired,
           (count(*) filter (where s <> 'Expired' and e >= p_today and e <= p_today + 30))::int as expiring_soon
    from r)
  select a.total, a.verified, a.submitted,
         greatest(0, a.total - a.verified - a.submitted - a.expired) as missing,
         a.expired, a.expiring_soon,
         case when a.expired > 0 then 'Failed'
              when a.expiring_soon > 0 then 'At Risk'
              when greatest(0, a.total - a.verified - a.submitted - a.expired) > 0 or a.submitted > 0 then 'Pending'
              else 'Compliant' end
  from a
$$;

revoke execute on function public.derive_compliance(public.requirement_status[], date[], date) from public, anon;
grant  execute on function public.derive_compliance(public.requirement_status[], date[], date) to authenticated, service_role;

create or replace view public.employee_compliance with (security_invoker = true) as
select e.id as employee_id,
       c.total, c.verified, c.submitted, c.missing, c.expired, c.expiring_soon,
       c.compliance_status
from public.employees e
left join lateral (
  select array_agg(q.status) as st, array_agg(q.expiration_date) as ex
  from public.employee_requirements q
  where q.employee_id = e.id
) a on true
cross join lateral public.derive_compliance(
  coalesce(a.st, '{}'::public.requirement_status[]),
  coalesce(a.ex, '{}'::date[]),
  (now() at time zone 'Asia/Manila')::date
) c;

revoke all on public.employee_compliance from public, anon;
grant  select on public.employee_compliance to authenticated, service_role;
