-- Private last name and student union (PM, 2026-12-09). Until now every signed-in user could read every column of
-- every profile ("Logged-in users read profiles" using (true) + a table-wide select grant). Other users only need a
-- donor's first name (Fridge feed, donation page), so they may now read just id + first_name. RLS filters rows, not
-- columns, so column grants do the hiding: selecting last_name or student_union_id fails with "permission denied".
-- The owner reads their own private columns through my_profile(). Writes are unchanged: own row only, names only.

revoke select on public.profiles from anon, authenticated;
grant select (id, first_name) on public.profiles to authenticated;

-- The signed-in user's own profile, private columns included. No parameters: it can only return the caller's row.
create or replace function public.my_profile()
returns table (first_name text, last_name text, student_union_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.first_name, p.last_name, p.student_union_id
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;
