# Offline Open Food Facts data

The donate form looks barcodes up in a local copy of Open Food Facts (OFF), so it works without internet at the fridge (frontend spec §9). This folder builds that copy.

## Build

```bash
python -m venv .venv && .venv/Scripts/pip install pyarrow fsspec aiohttp requests   # macOS/Linux: .venv/bin/pip
.venv/Scripts/python scripts/off/build_off_data.py
```

- Reads only the 6 needed columns of OFF's Parquet export on Hugging Face (about 470 MB of network transfer).
- Reads in batches that are retried and cached in `scripts/off/out/.cache/`, so an interrupted run resumes. Delete `.cache/` for a fresh build.
- Keeps products sold in Canada that have a barcode and calorie data, with the fields from spec §9.1.
- Writes `scripts/off/out/off-ca.json.gz` and `scripts/off/out/version.json` (git-ignored) and prints the record count and file size.

## Publish

The files go in the public `off-data` Storage bucket (migration `20261122210703_off_data_bucket.sql`):

```bash
npx supabase storage cp scripts/off/out/off-ca.json.gz ss:///off-data/off-ca.json.gz --remote --content-type application/gzip
npx supabase storage cp scripts/off/out/version.json ss:///off-data/version.json --remote --content-type application/json --cache-control "no-cache"
```

The app compares `version.json` with its stored copy after login and downloads the data again only when the version changed. Rebuilding monthly is not part of the MVP; rerun by hand when needed.

OFF data is licensed under the Open Database License (ODbL); the app credits Open Food Facts wherever the values are shown.
