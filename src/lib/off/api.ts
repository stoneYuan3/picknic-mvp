// Live Open Food Facts lookup for the "Picknic Summary" on the donation page (v3). Data is ODbL-licensed and
// crowd-sourced; the page says so and asks viewers to check the package themselves.
import { candidateCodes } from '@/lib/barcode';
import type { NutrientKey } from '@/lib/nutrition';

const FIELDS = [
  'product_name',
  'brands',
  'serving_size',
  'serving_quantity',
  'serving_quantity_unit',
  'nutriments',
  'allergens_tags',
  'traces_tags',
  'last_modified_t',
].join(',');

// Browsers can't set User-Agent, so OFF accepts X-User-Agent (allowed by its CORS headers)
const USER_AGENT = `Picknic/1.0 (${process.env.EXPO_PUBLIC_OFF_CONTACT || 'campus community fridge app'})`;

// Our nutrient keys -> OFF nutriment names (per 100 g / 100 mL, grams for mg nutrients, like the DB columns)
const NUTRIMENTS: Record<NutrientKey, string> = {
  energy_kcal_100g: 'energy-kcal_100g',
  fat_100g: 'fat_100g',
  saturated_fat_100g: 'saturated-fat_100g',
  trans_fat_100g: 'trans-fat_100g',
  carbohydrates_100g: 'carbohydrates_100g',
  fiber_100g: 'fiber_100g',
  sugars_100g: 'sugars_100g',
  proteins_100g: 'proteins_100g',
  cholesterol_100g: 'cholesterol_100g',
  sodium_100g: 'sodium_100g',
  potassium_100g: 'potassium_100g',
  calcium_100g: 'calcium_100g',
  iron_100g: 'iron_100g',
};

// OFF allergen tags -> allergens.code (Health Canada priority allergens). en:gluten also covers barley, rye and
// oats, so wheat is never derived; celery, lupin and non-allergen tags are ignored. Same map as scripts/off.
const ALLERGEN_MAP: Record<string, string> = {
  'en:peanuts': 'peanuts',
  'en:nuts': 'tree_nuts',
  'en:sesame-seeds': 'sesame',
  'en:milk': 'milk',
  'en:eggs': 'eggs',
  'en:fish': 'fish',
  'en:crustaceans': 'crustaceans_molluscs',
  'en:molluscs': 'crustaceans_molluscs',
  'en:soybeans': 'soy',
  'en:gluten': 'gluten',
  'en:mustard': 'mustard',
  'en:sulphur-dioxide-and-sulphites': 'sulphites',
};

export type OffProduct = {
  code: string;
  name: string | null;
  brands: string | null;
  serving_size: string | null;
  serving_quantity: number | null;
  serving_unit: 'g' | 'ml' | null;
  nutrients: Partial<Record<NutrientKey, number>>; // only values OFF has; missing = unknown, never 0
  contains: string[]; // allergen codes
  may_contain: string[];
  url: string;
};

export type OffLookup =
  | { status: 'found'; product: OffProduct; fetchedAt: number }
  | { status: 'not_found'; fetchedAt: number }
  | { status: 'rate_limited' }
  | { status: 'offline' };

type RawProduct = {
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  serving_quantity_unit?: string;
  nutriments?: Record<string, number | string>;
  allergens_tags?: string[];
  traces_tags?: string[];
};

function mapAllergens(tags: string[] | undefined): string[] {
  return [...new Set((tags ?? []).map((tag) => ALLERGEN_MAP[tag]).filter((code): code is string => !!code))].sort();
}

// "1 cup (250 mL)" -> ml when OFF has no serving_quantity_unit
function servingUnit(raw: RawProduct): 'g' | 'ml' | null {
  const unit = (raw.serving_quantity_unit ?? '').toLowerCase();
  if (unit === 'g' || unit === 'ml') return unit;
  const match = /(\d+(?:[.,]\d+)?)\s*(ml|g)\b/i.exec(raw.serving_size ?? '');
  return match ? (match[2].toLowerCase() as 'g' | 'ml') : null;
}

export function toProduct(code: string, raw: RawProduct): OffProduct {
  const nutrients: OffProduct['nutrients'] = {};
  for (const [key, name] of Object.entries(NUTRIMENTS) as [NutrientKey, string][]) {
    const value = Number(raw.nutriments?.[name]);
    if (raw.nutriments?.[name] !== undefined && raw.nutriments[name] !== '' && Number.isFinite(value) && value >= 0) {
      nutrients[key] = value;
    }
  }
  const quantity = Number(raw.serving_quantity);
  return {
    code,
    name: raw.product_name?.trim() || null,
    brands: raw.brands?.trim() || null,
    serving_size: raw.serving_size?.trim() || null,
    serving_quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null,
    serving_unit: servingUnit(raw),
    nutrients,
    contains: mapAllergens(raw.allergens_tags),
    may_contain: mapAllergens(raw.traces_tags),
    url: `https://world.openfoodfacts.org/product/${code}`,
  };
}

export async function lookupOff(barcode: string): Promise<OffLookup> {
  for (const code of candidateCodes(barcode)) {
    let res: Response;
    try {
      res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`, {
        headers: { 'X-User-Agent': USER_AGENT },
      });
    } catch {
      return { status: 'offline' };
    }
    if (res.status === 429) return { status: 'rate_limited' };
    if (res.status === 404) continue; // try the UPC-A / EAN-13 twin
    if (!res.ok) return { status: 'offline' };
    const body = (await res.json()) as { status?: number; product?: RawProduct };
    if (body.status === 1 && body.product) return { status: 'found', product: toProduct(code, body.product), fetchedAt: Date.now() };
  }
  return { status: 'not_found', fetchedAt: Date.now() };
}
