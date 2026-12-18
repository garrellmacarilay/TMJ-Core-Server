-- Signed-in applicants can read and mark their own notifications.
insert into public.role_permissions (role_id, permission_key)
select r.id, 'notifications:self'
from public.roles r
where r.name = 'Applicant'::public.role_name
on conflict (role_id, permission_key) do nothing;
