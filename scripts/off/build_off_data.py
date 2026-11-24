"""Build the offline Open Food Facts (OFF) lookup file for the donate form (frontend spec §9.1).

Reads only the 7 needed columns (~470 MB) of OFF's Parquet export on Hugging Face, keeps products sold in
Canada that have a barcode and calorie data, and writes:
  scripts/off/out/off-ca.json.gz  compact {"fields": [...], "rows": [[...], ...]}
  scripts/off/out/version.json    {"version", "built_at", "records", "bytes"}

The file is read in batches of row groups; each batch is retried on network errors and cached in
scripts/off/out/.cache/, so an interrupted run resumes where it stopped. Delete .cache/ to rebuild from scratch,
and always after changing the fields below (cached batches keep the old row shape).

allergen_codes: OFF "contains" allergens (allergens_tags) mapped to PicNic's Health Canada codes, or null when OFF
has none. Null means "unknown", never "allergen-free"; the app only pre-selects chips for the donor to check.

Requirements: Python 3.10+, `pip install pyarrow fsspec aiohttp requests`. Upload: see scripts/off/README.md.
OFF data is licensed under the Open Database License (ODbL); the app credits Open Food Facts.
"""

import gzip
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

import fsspec
import pyarrow.compute as pc
import pyarrow.parquet as pq

SOURCE = "https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet"
OUT_DIR = Path(__file__).parent / "out"
CACHE_DIR = OUT_DIR / ".cache"
COLUMNS = ["code", "countries_tags", "serving_size", "serving_quantity", "last_modified_t", "nutriments", "allergens_tags"]
BATCH_SIZE = 100  # row groups per request batch
WORKERS = 3
RETRIES = 8

# OffRecord field -> OFF nutriment name. Amounts are per 100 g / 100 mL in OFF units (grams for mg nutrients).
NUTRIENTS = {
    "energy_kcal_100g": "energy-kcal",
    "fat_100g": "fat",
    "saturated_fat_100g": "saturated-fat",
    "trans_fat_100g": "trans-fat",
    "carbohydrates_100g": "carbohydrates",
    "fiber_100g": "fiber",
    "sugars_100g": "sugars",
    "proteins_100g": "proteins",
    "cholesterol_100g": "cholesterol",
    "sodium_100g": "sodium",
    "potassium_100g": "potassium",
    "calcium_100g": "calcium",
    "iron_100g": "iron",
}
GRAM_FIELDS = {"fat_100g", "saturated_fat_100g", "trans_fat_100g", "carbohydrates_100g",
               "fiber_100g", "sugars_100g", "proteins_100g"}

# OFF allergen tag -> allergens.code (Health Canada priority allergens). en:gluten also covers barley, rye and oats,
# so wheat_triticale is never derived; celery, lupin and non-allergen tags are ignored. "May contain" (traces) is not used.
ALLERGEN_MAP = {
    "en:peanuts": "peanuts",
    "en:nuts": "tree_nuts",
    "en:sesame-seeds": "sesame",
    "en:milk": "milk",
    "en:eggs": "eggs",
    "en:fish": "fish",
    "en:crustaceans": "crustaceans_molluscs",
    "en:molluscs": "crustaceans_molluscs",
    "en:soybeans": "soy",
    "en:gluten": "gluten",
    "en:mustard": "mustard",
    "en:sulphur-dioxide-and-sulphites": "sulphites",
}

FIELDS = ["code", "serving_size", "serving_quantity", "serving_quantity_unit",
          *NUTRIENTS.keys(), "last_modified", "allergen_codes"]

MODIFIED = FIELDS.index("last_modified")  # newest OFF edit wins when a barcode appears twice

BARCODE_RE = re.compile(r"^[0-9]{8,14}$")
# "1 cup (250 mL)", "30 g", "2 cookies (28g)" -> amount and g/ml
SERVING_RE = re.compile(r"(\d+(?:[.,]\d+)?)\s*(ml|g)\b", re.IGNORECASE)


def clean_nutrient(field: str, value):
    """Plausibility limits per 100 g; out-of-range values become null. Decimals match the DB columns."""
    if value is None:
        return None
    value = float(value)
    if value != value:  # NaN
        return None
    if field == "energy_kcal_100g":
        limit, decimals = 1000, 1
    elif field in GRAM_FIELDS:
        limit, decimals = 100, 2
    else:
        limit, decimals = 100, 5
    if value < 0 or value > limit:
        return None
    return round(value, decimals)


def parse_serving(serving_size, serving_quantity):
    """Return (serving_quantity, unit) or (None, None); the DB requires both or neither."""
    unit = None
    amount = None
    if serving_size:
        matches = SERVING_RE.findall(serving_size)
        if matches:
            raw_amount, raw_unit = matches[-1]
            unit = raw_unit.lower()
            amount = float(raw_amount.replace(",", "."))
    try:
        quantity = float(serving_quantity) if serving_quantity not in (None, "") else amount
    except ValueError:
        quantity = amount
    if unit is None or quantity is None or quantity <= 0 or quantity >= 1_000_000:
        return None, None
    return round(quantity, 1), unit


def map_allergens(tags):
    """OFF allergens_tags -> sorted, unique PicNic codes, or None when nothing maps."""
    codes = sorted({ALLERGEN_MAP[t] for t in (tags or []) if t in ALLERGEN_MAP})
    return codes or None


def to_row(r: dict):
    code = r["code"]
    if not code or not BARCODE_RE.match(code):
        return None
    nutriments = {n["name"]: n["100g"] for n in (r["nutriments"] or []) if n and n.get("name")}
    energy = clean_nutrient("energy_kcal_100g", nutriments.get("energy-kcal"))
    if energy is None:
        return None
    quantity, unit = parse_serving(r["serving_size"], r["serving_quantity"])
    return [
        code,
        r["serving_size"] or None,
        quantity,
        unit,
        *[clean_nutrient(field, nutriments.get(name)) for field, name in NUTRIENTS.items()],
        int(r["last_modified_t"]) if r["last_modified_t"] else None,
        map_allergens(r["allergens_tags"]),
    ]


def read_batch(batch_index: int, row_groups: list[int]) -> list:
    cache = CACHE_DIR / f"batch-{batch_index:04d}.json"
    if cache.exists():
        return json.loads(cache.read_text())

    last_error = None
    for attempt in range(RETRIES):
        try:
            fs = fsspec.filesystem("https")
            with fs.open(SOURCE, cache_type="none") as f:
                table = pq.ParquetFile(f, pre_buffer=True).read_row_groups(row_groups, columns=COLUMNS)
            # Filter to Canadian products inside Arrow first; only those rows become Python objects (memory)
            table = table.combine_chunks()
            countries = table.column("countries_tags").chunk(0)
            matches = pc.equal(pc.list_flatten(countries), "en:canada")
            canada = table.take(pc.unique(pc.filter(pc.list_parent_indices(countries), matches)))
            del table
            rows = [row for row in map(to_row, canada.to_pylist()) if row]
            cache.write_text(json.dumps(rows))
            return rows
        except Exception as error:  # network/SSL hiccups: back off and retry this batch only
            last_error = error
            time.sleep(min(60, 2 ** attempt))
    raise RuntimeError(f"batch {batch_index} failed after {RETRIES} attempts: {last_error}")


def main() -> int:
    started = time.time()
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    with fsspec.filesystem("https").open(SOURCE) as f:
        num_row_groups = pq.ParquetFile(f).metadata.num_row_groups
    batches = [list(range(i, min(i + BATCH_SIZE, num_row_groups))) for i in range(0, num_row_groups, BATCH_SIZE)]
    print(f"Reading {num_row_groups} row groups in {len(batches)} batches ({len(COLUMNS)} columns, ~470 MB, {WORKERS} in parallel)...", flush=True)

    by_code: dict[str, list] = {}
    done = 0
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = [pool.submit(read_batch, i, groups) for i, groups in enumerate(batches)]
        for future in as_completed(futures):
            for row in future.result():
                existing = by_code.get(row[0])
                if existing is None or (row[MODIFIED] or 0) > (existing[MODIFIED] or 0):
                    by_code[row[0]] = row
            done += 1
            if done % 5 == 0 or done == len(batches):
                print(f"  {done}/{len(batches)} batches, {len(by_code):,} products, {time.time() - started:.0f}s", flush=True)

    rows = sorted(by_code.values(), key=lambda row: row[0])
    payload = json.dumps({"fields": FIELDS, "rows": rows}, separators=(",", ":"), ensure_ascii=False).encode()
    data_path = OUT_DIR / "off-ca.json.gz"
    data_path.write_bytes(gzip.compress(payload, compresslevel=9))

    built_at = datetime.now(timezone.utc)
    version = {
        "version": built_at.strftime("%Y%m%d%H%M%S"),
        "built_at": built_at.isoformat(),
        "records": len(rows),
        "bytes": data_path.stat().st_size,
    }
    (OUT_DIR / "version.json").write_text(json.dumps(version, indent=2))

    print(f"  {len(rows):,} unique Canadian products with calories")
    print(f"  raw JSON {len(payload) / 1e6:.1f} MB -> {data_path.name} {version['bytes'] / 1e6:.2f} MB")
    print(f"Done in {time.time() - started:.0f}s. Output: {OUT_DIR}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
