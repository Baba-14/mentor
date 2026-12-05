-- Run ONCE after 0001_init.sql, in Supabase → SQL Editor.
-- Replace the three values marked ← before running.
-- Then sign up in the app (or Auth → Users → Add user) with the same email;
-- the account links to this lead profile automatically.

with p as (
  insert into public.programmes (name, cohort, start_date)
  values ('Speech Mentorship Programme',   -- ← programme name
          'Cohort 1',                      -- ← cohort label
          current_date)
  returning id
), lead as (
  insert into public.profiles (programme_id, name, email, role)
  select id, 'Your Name', 'you@example.com', 'lead'   -- ← your name and email
  from p
  returning id, programme_id
)
update public.programmes set lead_id = lead.id
from lead where programmes.id = lead.programme_id;
