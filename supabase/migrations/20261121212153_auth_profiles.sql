-- 1. Allowed academic email domains (configurable list)
create table public.allowed_email_domains (
  domain text primary key check (domain = lower(domain))
);
alter table public.allowed_email_domains enable row level security;
-- no policies: the app can't read or change this table; only the hook can (security definer)
insert into public.allowed_email_domains (domain) values ('student.example.ca'); -- replace with real domains

-- 2. Before User Created hook: reject sign-ups from non-academic domains
create or replace function public.hook_restrict_signup_domain(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_domain text := lower(split_part(event->'user'->>'email', '@', 2));
begin
  if exists (select 1 from public.allowed_email_domains where domain = email_domain) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Please sign up with your university email address.'));
end;
$$;
grant execute on function public.hook_restrict_signup_domain to supabase_auth_admin;
revoke execute on function public.hook_restrict_signup_domain from authenticated, anon, public;

-- 3. profiles (matches the DB design)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null,
  last_voted_on date,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "Users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Users update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- column privileges: users may update only nickname; last_voted_on changes only through cast_vote (later)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (nickname) on public.profiles to authenticated;

-- 4. Create a profile automatically when an auth user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nickname'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();