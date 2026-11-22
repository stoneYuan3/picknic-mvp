-- Academic email domains allowed to sign up (exact match, lowercase).
-- Students and staff of major Metro Vancouver post-secondary schools; subdomains are not covered automatically.
insert into public.allowed_email_domains (domain) values
  -- University of British Columbia
  ('ubc.ca'),
  ('student.ubc.ca'),
  -- Simon Fraser University
  ('sfu.ca'),
  -- Emily Carr University of Art + Design
  ('ecuad.ca'),
  -- BCIT
  ('bcit.ca'),
  ('my.bcit.ca'),
  -- Langara College
  ('langara.ca'),
  ('mylangara.ca'),
  -- Douglas College
  ('douglascollege.ca'),
  ('student.douglascollege.ca'),
  -- Kwantlen Polytechnic University
  ('kpu.ca'),
  ('student.kpu.ca'),
  -- Capilano University
  ('capilanou.ca'),
  ('my.capilanou.ca'),
  -- Vancouver Community College
  ('vcc.ca'),
  ('student.vcc.ca'),
  -- Trinity Western University
  ('twu.ca'),
  ('mytwu.ca'),
  -- University Canada West
  ('ucanwest.ca'),
  ('myucwest.ca'),
  -- CDM
  ('thecdm.ca')
on conflict (domain) do nothing;

-- Remove the placeholder from the first migration
delete from public.allowed_email_domains where domain = 'student.example.ca';
