-- Nicknames are shown to every user ("<nickname> has donated …"), so the database now enforces what the app
-- already asks for: 1–30 characters, not blank. Users can change their nickname from Profile (column grant
-- update (nickname), auth migration). NOT VALID: existing rows aren't checked (a nickname made from a long email
-- prefix stays), only new inserts and updates. Non-destructive.
alter table public.profiles
  add constraint profiles_nickname_length check (char_length(trim(nickname)) between 1 and 30) not valid;
