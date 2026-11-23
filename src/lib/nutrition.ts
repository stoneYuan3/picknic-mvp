// Nutrition facts rules from the frontend spec §6: label order, units, checks and conversions.
// The database stores every amount per 100 g / 100 mL in Open Food Facts units (grams for mg nutrients).

export type NutrientKey =
  | 'energy_kcal_100g'
  | 'fat_100g'
  | 'saturated_fat_100g'
  | 'trans_fat_100g'
  | 'carbohydrates_100g'
  | 'fiber_100g'
  | 'sugars_100g'
  | 'proteins_100g'
  | 'cholesterol_100g'
  | 'sodium_100g'
  | 'potassium_100g'
  | 'calcium_100g'
  | 'iron_100g';

export type FormUnit = 'Cal' | 'g' | 'mg';

export type NutrientDef = {
  key: NutrientKey;
  label: string;
  unit: FormUnit;
  requiredAfterAutofill: boolean; // "Needed after auto-fill" (all 13 are required in manual mode)
  decimals: 0 | 1;
};

// Canadian Nutrition Facts table order (spec §6.4)
export const NUTRIENTS: NutrientDef[] = [
  { key: 'energy_kcal_100g', label: 'Calories', unit: 'Cal', requiredAfterAutofill: true, decimals: 0 },
  { key: 'fat_100g', label: 'Fat', unit: 'g', requiredAfterAutofill: true, decimals: 1 },
  { key: 'saturated_fat_100g', label: 'Saturated fat', unit: 'g', requiredAfterAutofill: true, decimals: 1 },
  { key: 'trans_fat_100g', label: 'Trans fat', unit: 'g', requiredAfterAutofill: false, decimals: 1 },
  { key: 'carbohydrates_100g', label: 'Carbohydrate', unit: 'g', requiredAfterAutofill: true, decimals: 1 },
  { key: 'fiber_100g', label: 'Fibre', unit: 'g', requiredAfterAutofill: false, decimals: 1 },
  { key: 'sugars_100g', label: 'Sugars', unit: 'g', requiredAfterAutofill: true, decimals: 1 },
  { key: 'proteins_100g', label: 'Protein', unit: 'g', requiredAfterAutofill: true, decimals: 1 },
  { key: 'cholesterol_100g', label: 'Cholesterol', unit: 'mg', requiredAfterAutofill: false, decimals: 0 },
  { key: 'sodium_100g', label: 'Sodium', unit: 'mg', requiredAfterAutofill: true, decimals: 0 },
  { key: 'potassium_100g', label: 'Potassium', unit: 'mg', requiredAfterAutofill: false, decimals: 0 },
  { key: 'calcium_100g', label: 'Calcium', unit: 'mg', requiredAfterAutofill: false, decimals: 0 },
  { key: 'iron_100g', label: 'Iron', unit: 'mg', requiredAfterAutofill: false, decimals: 1 },
];

export type ServingUnit = 'g' | 'ml';

// Values as typed in the form (strings), keyed by nutrient. '' = blank.
export type NutrientInputs = Partial<Record<NutrientKey, string>>;

export function parseAmount(text: string | undefined): number | null {
  if (text === undefined) return null;
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

// "1 cup (250 mL)" with a kitchen measure, "250 mL" without (spec §6.4)
export function buildServingSize(measure: string, amount: number, unit: ServingUnit): string {
  const metric = `${formatNumber(amount, 1)} ${unit === 'ml' ? 'mL' : 'g'}`;
  const kitchen = measure.trim();
  return kitchen ? `${kitchen} (${metric})` : metric;
}

export function formatNumber(value: number, maxDecimals: number): string {
  return String(Number(value.toFixed(maxDecimals)));
}

// Form value (per serving, in form units) -> stored value (per 100, in OFF units). Spec §6.7
export function toPer100(value: number, unit: FormUnit, servingQuantity: number): number {
  const inOffUnits = unit === 'mg' ? value / 1000 : value;
  return (inOffUnits * 100) / servingQuantity;
}

// Stored value (per 100, OFF units) -> form value per serving, or per 100 when servingQuantity is null. Spec §6.5
export function fromPer100(value: number, unit: FormUnit, servingQuantity: number | null): number {
  const perAmount = servingQuantity ? (value * servingQuantity) / 100 : value;
  return unit === 'mg' ? perAmount * 1000 : perAmount;
}

// Form value already per 100 (auto-filled record without serving), only units change
export function per100FormToOff(value: number, unit: FormUnit): number {
  return unit === 'mg' ? value / 1000 : value;
}

export type NutritionCheck = {
  errors: Partial<Record<NutrientKey, string>>;
  warning: string | null;
};

// Spec §6.6 checks on the values as entered (same basis for every field, so ratios hold)
export function checkNutrientValues(
  inputs: NutrientInputs,
  servingQuantity: number | null,
  servingUnit: ServingUnit | null,
): NutritionCheck {
  const errors: NutritionCheck['errors'] = {};
  const value = (key: NutrientKey) => parseAmount(inputs[key]);

  for (const def of NUTRIENTS) {
    const v = value(def.key);
    if (inputs[def.key]?.trim() && v === null) errors[def.key] = 'Enter a number.';
    else if (v !== null && v < 0) errors[def.key] = 'Must be 0 or more.';
  }

  const fat = value('fat_100g');
  const sat = value('saturated_fat_100g') ?? 0;
  const trans = value('trans_fat_100g') ?? 0;
  if (fat !== null && sat + trans > fat) {
    errors.saturated_fat_100g ??= 'Saturated + trans fat can’t be more than total fat.';
  }

  const carbs = value('carbohydrates_100g');
  const sugars = value('sugars_100g');
  const fibre = value('fiber_100g');
  if (carbs !== null && sugars !== null && sugars > carbs) {
    errors.sugars_100g ??= 'Sugars can’t be more than carbohydrate.';
  }
  if (carbs !== null && fibre !== null && fibre > carbs) {
    errors.fiber_100g ??= 'Fibre can’t be more than carbohydrate.';
  }

  let warning: string | null = null;
  const protein = value('proteins_100g');
  if (servingUnit === 'g' && servingQuantity && fat !== null && carbs !== null && protein !== null) {
    if (fat + carbs + protein > servingQuantity) warning = 'Please double-check these values.';
  }

  return { errors, warning };
}
