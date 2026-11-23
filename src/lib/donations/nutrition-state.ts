// Nutrition section logic (frontend spec §6): auto-fill from OFF, completeness, errors, and the saved payload.
import { emptyNutrition, type NutritionDraft } from '@/lib/donations/types';
import {
  NUTRIENTS,
  buildServingSize,
  checkNutrientValues,
  formatNumber,
  fromPer100,
  parseAmount,
  per100FormToOff,
  toPer100,
  type NutrientInputs,
  type NutrientKey,
  type ServingUnit,
} from '@/lib/nutrition';
import type { OffRecord } from '@/lib/off/types';

// Values are shown per serving when the OFF record has a metric serving, otherwise per 100 g / 100 mL (§6.5)
export function autofillServing(off: OffRecord): { quantity: number; unit: ServingUnit } | null {
  return off.serving_quantity && off.serving_quantity_unit
    ? { quantity: off.serving_quantity, unit: off.serving_quantity_unit }
    : null;
}

export function autofillFromOff(off: OffRecord): NutritionDraft {
  const serving = autofillServing(off);
  const values: NutrientInputs = {};
  for (const def of NUTRIENTS) {
    const stored = off[def.key];
    values[def.key] =
      stored === null ? '' : formatNumber(fromPer100(stored, def.unit, serving?.quantity ?? null), def.decimals);
  }
  return { ...emptyNutrition(), mode: 'autofilled', barcode: off.code, off, initialValues: values, values };
}

// After a scan with no match (or before the OFF file is downloaded): manual entry, barcode kept (§6.3)
export function manualAfterScan(barcode: string, notice: 'no_match' | 'not_ready'): NutritionDraft {
  return { ...emptyNutrition(), mode: 'manual', barcode, notice };
}

// "Switch to manual entry" clears the values and keeps the barcode (§6.5)
export function switchToManual(n: NutritionDraft): NutritionDraft {
  return { ...emptyNutrition(), mode: 'manual', barcode: n.barcode };
}

// The serving the donor's numbers refer to, e.g. "1 cup (250 mL)", or null if not set yet
export function servingLabel(n: NutritionDraft): string | null {
  if (n.mode === 'autofilled' && n.off) {
    const serving = autofillServing(n.off);
    if (!serving) return n.off.serving_quantity_unit === 'ml' ? '100 mL' : '100 g';
    return n.off.serving_size ?? buildServingSize('', serving.quantity, serving.unit);
  }
  const amount = parseAmount(n.amount);
  if (n.mode === 'manual' && amount && amount > 0 && n.unit) return buildServingSize(n.measure, amount, n.unit);
  return null;
}

export function isNutritionUntouched(n: NutritionDraft): boolean {
  if (n.mode === 'empty') return true;
  if (n.mode === 'autofilled') return false;
  const anyValue = Object.values(n.values).some((v) => v?.trim());
  return !anyValue && !n.amount.trim() && !n.measure.trim() && !n.unit && !n.barcode;
}

export function wasEditedByDonor(n: NutritionDraft): boolean {
  return n.mode === 'autofilled' && NUTRIENTS.some((def) => (n.values[def.key] ?? '') !== (n.initialValues[def.key] ?? ''));
}

export type NutritionValidation = {
  complete: boolean;
  fieldErrors: Partial<Record<NutrientKey, string>>;
  amountError: string | null;
  unitError: string | null;
  warning: string | null;
  hasValueErrors: boolean; // §6.6 errors (block Submit even in optional mode)
};

export function validateNutrition(n: NutritionDraft): NutritionValidation {
  const fieldErrors: NutritionValidation['fieldErrors'] = {};
  let amountError: string | null = null;
  let unitError: string | null = null;

  let quantity: number | null = null;
  let unit: ServingUnit | null = null;

  if (n.mode === 'manual') {
    quantity = parseAmount(n.amount);
    unit = n.unit;
    if (quantity === null || quantity <= 0) amountError = 'Enter the serving amount.';
    if (!unit) unitError = 'Choose g or mL.';
  } else if (n.mode === 'autofilled' && n.off) {
    const serving = autofillServing(n.off);
    quantity = serving?.quantity ?? null;
    unit = serving?.unit ?? null;
  }

  const checks = checkNutrientValues(n.values, quantity, unit);
  Object.assign(fieldErrors, checks.errors);
  const hasValueErrors = Object.keys(checks.errors).length > 0;

  // Manual: all 13 required. Auto-filled: only the "needed after auto-fill" ones (§6.4, §6.5)
  for (const def of NUTRIENTS) {
    const required = n.mode === 'manual' || def.requiredAfterAutofill;
    if (required && !n.values[def.key]?.trim()) fieldErrors[def.key] ??= 'Required';
  }

  const complete =
    n.mode !== 'empty' && !amountError && !unitError && Object.keys(fieldErrors).length === 0;

  return { complete, fieldErrors, amountError, unitError, warning: checks.warning, hasValueErrors };
}

// Column precision of nutrition_facts (numeric(6,1) energy, (6,2) grams, (9,5) gram-stored mg nutrients)
function roundForColumn(key: NutrientKey, value: number): number {
  const decimals = key === 'energy_kcal_100g' ? 1 : NUTRIENTS.find((d) => d.key === key)?.unit === 'g' ? 2 : 5;
  return Number(value.toFixed(decimals));
}

export type NutritionPayload = Record<string, string | number | boolean | null | Record<string, never>>;

// The nutrition_facts part of the submit_donation payload (§6.7); null when the section is empty
export function nutritionPayload(n: NutritionDraft): NutritionPayload | null {
  if (n.mode === 'empty' || isNutritionUntouched(n)) return null;

  const payload: NutritionPayload = {
    barcode: n.barcode,
    extra_nutrients: {},
  };

  if (n.mode === 'manual') {
    const quantity = parseAmount(n.amount)!;
    const unit = n.unit!;
    Object.assign(payload, {
      source: 'manual',
      edited_by_donor: false,
      off_last_modified: null,
      serving_size: buildServingSize(n.measure, quantity, unit),
      serving_quantity: quantity,
      serving_quantity_unit: unit,
    });
    for (const def of NUTRIENTS) {
      const value = parseAmount(n.values[def.key]);
      payload[def.key] = value === null ? null : roundForColumn(def.key, toPer100(value, def.unit, quantity));
    }
    return payload;
  }

  // Auto-filled: untouched fields keep the exact OFF value; edited fields are converted like manual entry
  const off = n.off!;
  const serving = autofillServing(off);
  Object.assign(payload, {
    source: 'open_food_facts',
    edited_by_donor: wasEditedByDonor(n),
    off_last_modified: off.last_modified ? new Date(off.last_modified * 1000).toISOString() : null,
    serving_size: off.serving_size,
    serving_quantity: serving?.quantity ?? null,
    serving_quantity_unit: serving?.unit ?? null,
  });
  for (const def of NUTRIENTS) {
    const typed = n.values[def.key] ?? '';
    if (typed === (n.initialValues[def.key] ?? '')) {
      payload[def.key] = off[def.key];
      continue;
    }
    const value = parseAmount(typed);
    if (value === null) payload[def.key] = null;
    else if (serving) payload[def.key] = roundForColumn(def.key, toPer100(value, def.unit, serving.quantity));
    else payload[def.key] = roundForColumn(def.key, per100FormToOff(value, def.unit));
  }
  return payload;
}
