-- MentorFlow — initial schema with Row Level Security.
-- Paste into Supabase → SQL Editor → Run. Safe to run once on a fresh project.
--
-- How sign-in links to people:
--   The lead adds a person (a row in `profiles`) with their email.
--   When that person later signs up with the same email, the trigger at the
--   bottom links their auth account to the profile (`profiles.user_id`).
--   Someone who signs up with an email nobody added gets no profile and sees nothing.

create extension if not exists pgcrypto;

-- ───────────────────────── Tables ─────────────────────────

create table public.programmes (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  cohort          text,
  start_date      date,
  weeks           int  not null default 8 check (weeks between 1 and 52),
  frequency       text,
  session_minutes int  not null default 60,
  practice_target int  not null default 2,
  at_risk_days    int  not null default 14,
  automations     jsonb not null default '{"at_risk": true, "reminders": true, "pulse": true}',
  lead_id         uuid,                    -- FK added after profiles exists
  created_at      timestamptz not null default now(),
  updated_at      timestamptz
);

create table public.profiles (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid unique references auth.users (id) on delete set null,
  programme_id      uuid references public.programmes (id) on delete cascade,
  name              text not null,
  email             text not null,
  role              text not null check (role in ('lead', 'mentor', 'mentee')),
  focus             text,
  goal              text,
  recording_consent boolean not null default false,
  status            text not null default 'active' check (status in ('active', 'paused', 'completed')),
  joined            date default current_date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz
);
create unique index profiles_email_key on public.profiles (lower(email));

alter table public.programmes
  add constraint programmes_lead_id_fkey
  foreign key (lead_id) references public.profiles (id) on delete set null;

create table public.matches (
  id         uuid primary key default gen_random_uuid(),
  mentor_id  uuid not null references public.profiles (id) on delete cascade,
  mentee_id  uuid not null unique references public.profiles (id) on delete cascade,
  start_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index on public.matches (mentor_id);

create table public.sessions (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references public.matches (id) on delete cascade,
  week        int,
  date        date,
  time        time,
  title       text,
  location    text,
  status      text not null default 'scheduled' check (status in ('scheduled', 'completed')),
  agenda_done int[] not null default '{}',
  notes       text,
  commitment  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);
create index on public.sessions (match_id);

create table public.assessments (
  id             uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.profiles (id) on delete cascade,
  stage          text not null check (stage in ('baseline', 'midpoint', 'final')),
  date           date,
  scores         jsonb not null default '{}',
  notes          text,
  assessor_id    uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz,
  unique (participant_id, stage)
);

create table public.practice_logs (
  id             uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.profiles (id) on delete cascade,
  date           date,
  kind           text,
  minutes        int check (minutes >= 0),
  anxiety        int check (anxiety between 1 and 10),
  fillers        int check (fillers >= 0),
  recording_url  text,
  reflection     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz
);
create index on public.practice_logs (participant_id);

create table public.resources (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  kind        text,
  week        int,
  url         text,
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

-- ───────────────────────── updated_at ─────────────────────────

create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['programmes','profiles','matches','sessions','assessments','practice_logs','resources'] loop
    execute format('create trigger touch_updated_at before update on public.%I
                    for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ───────────────────────── Helper functions ─────────────────────────
-- SECURITY DEFINER so policies can look up the caller without recursing into RLS.

create function public.my_profile_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.profiles where user_id = auth.uid()
$$;

create function public.is_lead() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where user_id = auth.uid() and role = 'lead')
$$;

create function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where user_id = auth.uid())
$$;

-- True if the caller is the mentor of this mentee.
create function public.mentors(p_mentee uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.matches
                 where mentee_id = p_mentee and mentor_id = public.my_profile_id())
$$;

-- True if the caller is the mentee of this mentor.
create function public.mentored_by(p_mentor uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.matches
                 where mentor_id = p_mentor and mentee_id = public.my_profile_id())
$$;

-- 'mentor' / 'mentee' if the caller is part of this match, else null.
create function public.match_role(p_match uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when m.mentor_id = public.my_profile_id() then 'mentor'
              when m.mentee_id = public.my_profile_id() then 'mentee' end
  from public.matches m where m.id = p_match
$$;

-- ───────────────────────── Row Level Security ─────────────────────────

alter table public.programmes    enable row level security;
alter table public.profiles      enable row level security;
alter table public.matches       enable row level security;
alter table public.sessions      enable row level security;
alter table public.assessments   enable row level security;
alter table public.practice_logs enable row level security;
alter table public.resources     enable row level security;

-- Programme settings: everyone in the programme reads, the lead writes.
create policy "members read programme" on public.programmes
  for select to authenticated using (public.is_member());
create policy "lead writes programme" on public.programmes
  for all to authenticated using (public.is_lead()) with check (public.is_lead());

-- Profiles: lead sees everyone; others see themselves, the lead, and their match partners.
create policy "read profiles" on public.profiles
  for select to authenticated using (
    public.is_lead()
    or user_id = auth.uid()
    or (role = 'lead' and public.is_member())
    or public.mentors(id)
    or public.mentored_by(id)
  );
create policy "lead writes profiles" on public.profiles
  for all to authenticated using (public.is_lead()) with check (public.is_lead());
-- People may edit their own profile; the guard trigger below limits which fields.
create policy "self updates profile" on public.profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Matches: lead writes; mentor and mentee read their own.
create policy "read matches" on public.matches
  for select to authenticated using (
    public.is_lead() or mentor_id = public.my_profile_id() or mentee_id = public.my_profile_id()
  );
create policy "lead writes matches" on public.matches
  for all to authenticated using (public.is_lead()) with check (public.is_lead());

-- Sessions: lead all; mentor read/write own matches; mentee read own, edit commitment only.
create policy "read sessions" on public.sessions
  for select to authenticated using (public.is_lead() or public.match_role(match_id) is not null);
create policy "lead or mentor writes sessions" on public.sessions
  for all to authenticated
  using (public.is_lead() or public.match_role(match_id) = 'mentor')
  with check (public.is_lead() or public.match_role(match_id) = 'mentor');
create policy "mentee updates own session" on public.sessions
  for update to authenticated
  using (public.match_role(match_id) = 'mentee')
  with check (public.match_role(match_id) = 'mentee');

-- Assessments: lead all; mentor read/write own mentees; mentee reads own.
create policy "read assessments" on public.assessments
  for select to authenticated using (
    public.is_lead() or public.mentors(participant_id) or participant_id = public.my_profile_id()
  );
create policy "lead or mentor writes assessments" on public.assessments
  for all to authenticated
  using (public.is_lead() or public.mentors(participant_id))
  with check (public.is_lead() or public.mentors(participant_id));

-- Practice logs: lead all; mentor own mentees; mentee own.
create policy "practice logs access" on public.practice_logs
  for all to authenticated
  using (public.is_lead() or public.mentors(participant_id) or participant_id = public.my_profile_id())
  with check (public.is_lead() or public.mentors(participant_id) or participant_id = public.my_profile_id());

-- Resources: members read, lead writes.
create policy "members read resources" on public.resources
  for select to authenticated using (public.is_member());
create policy "lead writes resources" on public.resources
  for all to authenticated using (public.is_lead()) with check (public.is_lead());

-- ───────────────────────── Column guards ─────────────────────────
-- RLS works on rows, not columns. These triggers stop non-leads from changing
-- fields they shouldn't (e.g. a mentee promoting themselves to lead).
-- Admin connections (SQL editor, service role) are not restricted.

create function public.guard_profile_update() returns trigger
language plpgsql as $$
begin
  if current_user not in ('authenticated', 'anon') or public.is_lead() then
    return new;
  end if;
  if (to_jsonb(new) - array['name','focus','goal','recording_consent','updated_at'])
     is distinct from
     (to_jsonb(old) - array['name','focus','goal','recording_consent','updated_at']) then
    raise exception 'You can only change your name, focus, goal and recording consent';
  end if;
  return new;
end $$;

create trigger guard_profile_update before update on public.profiles
  for each row execute function public.guard_profile_update();

create function public.guard_session_update() returns trigger
language plpgsql as $$
begin
  if current_user not in ('authenticated', 'anon')
     or public.is_lead()
     or public.match_role(old.match_id) = 'mentor' then
    return new;
  end if;
  if (to_jsonb(new) - array['commitment','updated_at'])
     is distinct from
     (to_jsonb(old) - array['commitment','updated_at']) then
    raise exception 'Mentees can only change the session commitment';
  end if;
  return new;
end $$;

create trigger guard_session_update before update on public.sessions
  for each row execute function public.guard_session_update();

-- ───────────────────────── Link sign-ups to profiles ─────────────────────────

create function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
     set user_id = new.id
   where lower(email) = lower(new.email)
     and user_id is null;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.link_auth_user();
