-- Link profiles to logins that already exist.
-- 0001 only links when a login is created AFTER the profile. This also covers
-- the other order: a profile added (or its email corrected) for an existing login.

create function public.link_existing_login() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is null then
    select u.id into new.user_id
      from auth.users u
     where lower(u.email) = lower(new.email)
       and not exists (select 1 from public.profiles p where p.user_id = u.id and p.id <> new.id)
     limit 1;
  end if;
  return new;
end $$;

create trigger link_existing_login before insert or update of email on public.profiles
  for each row execute function public.link_existing_login();

-- Repair anything already out of step.
update public.profiles p
   set user_id = u.id
  from auth.users u
 where p.user_id is null
   and lower(p.email) = lower(u.email)
   and not exists (select 1 from public.profiles x where x.user_id = u.id);
