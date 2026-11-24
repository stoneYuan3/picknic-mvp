# Offline Open Food Facts data

The donate form looks barcodes up in a local copy of Open Food Facts (OFF), so it works without internet at the fridge (frontend spec §9). This folder builds that copy.

## Build

```bash
python -m venv .venv && .venv/Scripts/pip install pyarrow fsspec aiohttp requests   # macOS/Linux: .venv/bin/pip
.venv/Scripts/python scripts/off/build_off_data.py
```

- Reads only the 7 needed columns of OFF's Parquet export on Hugging Face (about 470 MB of network transfer).
- Reads in batches that are retried and cached in `scripts/off/out/.cache/`, so an interrupted run resumes. Delete `.cache/` for a fresh build, and always after changing the fields the script writes (cached batches keep the old row shape).
- Keeps products sold in Canada that have a barcode and calorie data, with the fields from spec §9.1.
- Adds `allergen_codes`: OFF's "contains" allergens mapped to PicNic's Health Canada codes (`ALLERGEN_MAP`), or `null` when OFF has none. The donate form pre-selects these chips for the donor to check; `null` means unknown, never allergen-free. "May contain" (traces) and wheat (OFF only tags gluten) are left to the donor.
- Writes `scripts/off/out/off-ca.json.gz` and `scripts/off/out/version.json` (git-ignored) and prints the record count and file size.

## Publish

The files go in the public `off-data` Storage bucket (migration `20261122210703_off_data_bucket.sql`):

```bash
npx supabase storage cp scripts/off/out/off-ca.json.gz ss:///off-data/off-ca.json.gz --remote --content-type application/gzip --cache-control "no-cache"
npx supabase storage cp scripts/off/out/version.json ss:///off-data/version.json --remote --content-type application/json --cache-control "no-cache"
```

npx supabase storage rm ss:///off-data/off-ca.json.gz --remote --experimental

npx supabase storage cp scripts/off/out/off-ca.json.gz ss:///off-data/off-ca.json.gz --remote --content-type application/gzip --cache-control "no-cache" --experimental

npx supabase storage rm ss:///off-data/version.json --remote --experimental

npx supabase storage cp scripts/off/out/version.json ss:///off-data/version.json --remote --content-type application/json --cache-control "no-cache" --experimental


**Republishing:** `storage cp` won't overwrite an existing file, so run `npx supabase storage rm ss:///off-data/<file> --remote` before each `cp`. Always upload the data file first and `version.json` last: phones download only when the version changes, so the new data must already be in place. Both files use `no-cache` so the storage CDN never serves an old data file under a new version. (The first upload used the default `max-age=3600`; if republishing over that, wait an hour between the two files.)

The app compares `version.json` with its stored copy after login and downloads the data again only when the version changed. Rebuilding monthly is not part of the MVP; rerun by hand when needed.

OFF data is licensed under the Open Database License (ODbL); the app credits Open Food Facts wherever the values are shown.
