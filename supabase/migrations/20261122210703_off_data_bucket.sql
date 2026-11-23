-- Public bucket for the offline Open Food Facts lookup file (frontend spec §9.2):
-- off-ca.json.gz (Canadian products, built by scripts/off/build_off_data.py) and version.json.
-- Public = anyone can read; no upload policies, so only admins add files (supabase storage cp --remote).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('off-data', 'off-data', true, 52428800, array['application/gzip', 'application/json'])
on conflict (id) do nothing;
