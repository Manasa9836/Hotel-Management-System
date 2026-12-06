-- =====================================================================
-- Demo staff profiles
-- BEFORE running this, create 3 users in the dashboard:
--   Authentication -> Users -> Add user -> Create new user
--   (tick "Auto Confirm User"), using these emails and passwords:
--       admin@rms.local       admin123
--       frontdesk@rms.local   front123
--       accounts@rms.local    accounts123
-- The app will turn the username "admin" into "admin@rms.local" when
-- signing in (Stage 3), so the login screen keeps working with usernames.
-- NOTE: Supabase wants passwords of 6+ characters; these are fine.
-- Change these passwords before you show the project to anyone.
-- =====================================================================

insert into public.profiles (id, name, username, role)
select u.id, v.name, v.username, v.role::public.user_role
from (values
  ('admin@rms.local',     'Anita Rao',  'admin',     'admin'),
  ('frontdesk@rms.local', 'Priya Nair', 'frontdesk', 'frontdesk'),
  ('accounts@rms.local',  'Meera Iyer', 'accounts',  'accountant')
) as v(email, name, username, role)
join auth.users u on u.email = v.email
on conflict (id) do update
  set name = excluded.name, username = excluded.username, role = excluded.role;

-- Should return 3 rows:
select username, role from public.profiles order by username;
