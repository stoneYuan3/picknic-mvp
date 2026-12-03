-- Passwordless sign-up (#doc/claude-plans/passwordless-signup.md). Students sign up with first name, last name,
-- student union and a student email whose domain belongs to that union; there is no password, code or email. The
-- Edge Function student-sign-in checks the union, creates or finds the user and hands back a one-time token the
-- app exchanges for a session. Signing up again with the same email signs into the same account.
--
-- DESTRUCTIVE on purpose (agreed with the team): drops profiles.nickname (the older review branches that read it
-- stop working against this database), drops the unused last_voted_* columns and wipes every password.

-- 1. Student unions: the Sign Up list. Each union's domains are its school's (same as allowed_email_domains, which
-- stays as the before-user-created hook's guard). Readable before sign-in, so anon may select.
create table public.student_unions (
  id text primary key,
  name text not null unique,
  domains text[] not null check (cardinality(domains) > 0),
  sort int not null default 0
);
alter table public.student_unions enable row level security;
create policy "Anyone reads student unions" on public.student_unions for select to anon, authenticated using (true);
grant select on public.student_unions to anon, authenticated;

insert into public.student_unions (id, name, domains, sort) values
  ('ubc-ams', 'UBC Alma Mater Society (AMS)', array['ubc.ca', 'student.ubc.ca'], 10),
  ('ubc-gss', 'UBC Graduate Student Society (GSS)', array['ubc.ca', 'student.ubc.ca'], 20),
  ('sfss', 'Simon Fraser Student Society (SFSS)', array['sfu.ca'], 30),
  ('sfu-gss', 'Graduate Student Society of SFU', array['sfu.ca'], 40),
  ('ecuad', 'Emily Carr Students'' Union', array['ecuad.ca'], 50),
  ('capilano', 'Capilano Students'' Union', array['capilanou.ca', 'my.capilanou.ca'], 60),
  ('langara', 'Langara Students'' Union', array['langara.ca', 'mylangara.ca'], 70),
  ('douglas', 'Douglas Students'' Union', array['douglascollege.ca', 'student.douglascollege.ca'], 80),
  ('bcitsa', 'BCIT Student Association', array['bcit.ca', 'my.bcit.ca'], 90),
  ('kpu', 'Kwantlen Student Association', array['kpu.ca', 'student.kpu.ca'], 100),
  ('vcc', 'VCC Students'' Union', array['vcc.ca', 'student.vcc.ca'], 110),
  ('twu', 'TWU Student Association', array['twu.ca', 'mytwu.ca'], 120),
  ('ucw', 'UCW Student Association', array['ucanwest.ca', 'myucwest.ca'], 130),
  ('cdm', 'Centre for Digital Media', array['thecdm.ca'], 140)
on conflict (id) do nothing;

-- 2. Profiles: first name (shown to everyone on donations), last name, union. Existing users keep their nickname
-- as their first name and can add a last name from Profile.
alter table public.profiles
  add column first_name text,
  add column last_name text,
  add column student_union_id text references public.student_unions (id) on delete set null;

update public.profiles
set first_name = left(coalesce(nullif(trim(nickname), ''), 'Student'), 30)
where first_name is null;

alter table public.profiles
  alter column first_name set not null,
  add constraint profiles_first_name_length check (char_length(trim(first_name)) between 1 and 30),
  add constraint profiles_last_name_length check (last_name is null or char_length(trim(last_name)) between 1 and 30);

-- nickname is replaced by first_name; last_voted_* have been unused since 20261203120000_three_votes_per_day.sql
alter table public.profiles
  drop column nickname,
  drop column last_voted_on,
  drop column last_voted_food_type_id;

-- Users may change only their names (the union is set at sign-up)
grant update (first_name, last_name) on public.profiles to authenticated;

-- 3. New users: names and union come from the user metadata set by student-sign-in
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, first_name, last_name, student_union_id)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'first_name'), ''), split_part(new.email, '@', 1)), 30),
    nullif(trim(new.raw_user_meta_data->>'last_name'), ''),
    (select u.id from public.student_unions u where u.id = new.raw_user_meta_data->>'student_union_id')
  );
  return new;
end;
$$;

-- 4. Wipe every password: the app no longer signs in with one. An empty value is what Supabase stores for users
-- created without a password, so password sign-in fails for everyone from now on.
update auth.users set encrypted_password = '' where encrypted_password is not null and encrypted_password <> '';
