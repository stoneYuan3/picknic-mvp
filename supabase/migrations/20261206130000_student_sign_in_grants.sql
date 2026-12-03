-- The Edge Function student-sign-in runs as service_role, which skips RLS but, in this project, still needs table
-- grants (new tables aren't exposed to any API role by default). 20261205120000_passwordless_signup.sql only
-- granted anon/authenticated, so the function's union lookup got a 403 and every sign-up failed.
-- student-sign-in reads the union's domains and updates a returning student's names (the update filters on id).
grant select on public.student_unions to service_role;
grant select (id), update (first_name, last_name, student_union_id) on public.profiles to service_role;
