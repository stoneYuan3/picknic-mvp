// One product from the offline Open Food Facts file (frontend spec §9.3). Missing values are null.
export type OffRecord = {
  code: string;
  serving_size: string | null;
  serving_quantity: number | null;
  serving_quantity_unit: 'g' | 'ml' | null;
  energy_kcal_100g: number | null;
  fat_100g: number | null;
  saturated_fat_100g: number | null;
  trans_fat_100g: number | null;
  carbohydrates_100g: number | null;
  fiber_100g: number | null;
  sugars_100g: number | null;
  proteins_100g: number | null;
  cholesterol_100g: number | null;
  sodium_100g: number | null;
  potassium_100g: number | null;
  calcium_100g: number | null;
  iron_100g: number | null;
  last_modified: number | null; // OFF last_modified_t (unix seconds)
  // OFF "contains" allergens as allergens.code values; null = unknown (never "allergen-free").
  // Missing in files built before allergens were added, so read it as `?? null`.
  allergen_codes?: string[] | null;
};

// Shape of off-ca.json.gz written by scripts/off/build_off_data.py
export type OffFile = {
  fields: (keyof OffRecord)[];
  rows: (string | number | null)[][];
};

export type OffVersion = {
  version: string;
  built_at: string;
  records: number;
  bytes: number;
};

export function rowToRecord(fields: OffFile['fields'], row: OffFile['rows'][number]): OffRecord {
  const record = {} as Record<string, unknown>;
  fields.forEach((field, i) => {
    record[field] = row[i] ?? null;
  });
  return record as OffRecord;
}
