import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';

import { BarcodeScanner } from '@/components/donate/barcode-scanner';
import { FormField } from '@/components/donate/form-field';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  autofillFromOff,
  manualAfterScan,
  servingLabel,
  switchToManual,
  type NutritionValidation,
} from '@/lib/donations/nutrition-state';
import { emptyNutrition, type NutritionDraft } from '@/lib/donations/types';
import { NUTRIENTS, type NutrientDef, type ServingUnit } from '@/lib/nutrition';
import { isLookupReady, lookupBarcode } from '@/lib/off/lookup';

type NutritionSectionProps = {
  value: NutritionDraft;
  onChange: (next: NutritionDraft) => void;
  required: boolean | null; // null until a food type is chosen
  validation: NutritionValidation;
  showErrors: boolean;
  error?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
};

// Nutrition Facts section (spec §6): Empty -> Scanning -> Auto-filled from OFF, or Manual entry
export function NutritionSection({ value, onChange, required, validation, showErrors, error, onLayout }: NutritionSectionProps) {
  const [scanning, setScanning] = useState(false);

  async function handleScanned(code: string) {
    setScanning(false);
    if (!(await isLookupReady())) {
      onChange(manualAfterScan(code, 'not_ready'));
      return;
    }
    const record = await lookupBarcode(code);
    onChange(record ? autofillFromOff(record) : manualAfterScan(code, 'no_match'));
  }

  const badge = <Badge required={required === true} />;
  const helper = required === null ? 'Choose a food type first to see if this is required.' : undefined;

  return (
    <FormField label="Nutrition facts" badge={badge} helper={helper} error={error} onLayout={onLayout}>
      {value.mode === 'empty' ? (
        <View style={styles.emptyState}>
          <Button title="Scan barcode" onPress={() => setScanning(true)} />
          <LinkButton label="No barcode? Enter manually" onPress={() => onChange({ ...emptyNutrition(), mode: 'manual' })} />
        </View>
      ) : value.mode === 'autofilled' ? (
        <AutofilledState value={value} onChange={onChange} validation={validation} showErrors={showErrors} />
      ) : (
        <ManualState value={value} onChange={onChange} validation={validation} showErrors={showErrors} />
      )}

      <BarcodeScanner
        visible={scanning}
        onScanned={handleScanned}
        onCancel={() => setScanning(false)}
        onManual={() => {
          setScanning(false);
          onChange({ ...emptyNutrition(), mode: 'manual' });
        }}
      />
    </FormField>
  );
}

type StateProps = {
  value: NutritionDraft;
  onChange: (next: NutritionDraft) => void;
  validation: NutritionValidation;
  showErrors: boolean;
};

function AutofilledState({ value, onChange, validation, showErrors }: StateProps) {
  const serving = servingLabel(value);
  return (
    <View style={styles.state}>
      <Notice text="Filled from Open Food Facts – check against the package." />
      <ThemedText type="small" themeColor="textSecondary">
        Barcode {value.barcode} · Values per {serving}
      </ThemedText>
      <NutrientFields value={value} onChange={onChange} validation={validation} showErrors={showErrors} serving={serving} highlightMissing />
      {validation.warning ? <Notice text={validation.warning} /> : null}
      <ThemedText type="small" themeColor="textSecondary">
        Nutrition data from Open Food Facts (ODbL)
      </ThemedText>
      <View style={styles.row}>
        <Button title="Switch to manual entry" variant="secondary" onPress={() => onChange(switchToManual(value))} />
        <Button title="Remove nutrition facts" variant="secondary" onPress={() => onChange(emptyNutrition())} />
      </View>
    </View>
  );
}

function ManualState({ value, onChange, validation, showErrors }: StateProps) {
  const theme = useTheme();
  const serving = servingLabel(value);
  const set = (patch: Partial<NutritionDraft>) => onChange({ ...value, ...patch });

  return (
    <View style={styles.state}>
      {value.notice === 'no_match' ? <Notice text="We don’t have this product yet – please enter the label values." /> : null}
      {value.notice === 'not_ready' ? <Notice text="Product lookup isn’t ready yet – please enter the label values." /> : null}
      {value.barcode ? (
        <ThemedText type="small" themeColor="textSecondary">
          Barcode {value.barcode}
        </ThemedText>
      ) : null}

      <View style={[styles.servingBox, { borderColor: theme.line }]}>
        <ThemedText type="smallBold">Serving size (as shown at the top of the label)</ThemedText>
        <View style={styles.servingRow}>
          <ThemedText>Per</ThemedText>
          <NumberInput
            value={value.measure}
            onChangeText={(measure) => set({ measure: measure.slice(0, 40) })}
            placeholder="1 cup"
            keyboardType="default"
            style={styles.measure}
            accessibilityLabel="Kitchen measure (optional)"
          />
          <NumberInput
            value={value.amount}
            onChangeText={(amount) => set({ amount })}
            placeholder="250"
            invalid={showErrors && !!validation.amountError}
            style={styles.amount}
            accessibilityLabel="Serving amount"
          />
          <UnitToggle value={value.unit} invalid={showErrors && !!validation.unitError} onChange={(unit) => set({ unit })} />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {serving ? `Preview: "Per ${serving}"` : 'Kitchen measure is optional; amount and unit are required.'}
        </ThemedText>
        {showErrors && (validation.amountError || validation.unitError) ? (
          <ThemedText type="small" themeColor="danger">
            {[validation.amountError, validation.unitError].filter(Boolean).join(' ')}
          </ThemedText>
        ) : null}
      </View>

      <NutrientFields value={value} onChange={onChange} validation={validation} showErrors={showErrors} serving={serving} />
      {validation.warning ? <Notice text={validation.warning} /> : null}
      <Button title="Remove nutrition facts" variant="secondary" onPress={() => onChange(emptyNutrition())} />
    </View>
  );
}

function NutrientFields({
  value,
  onChange,
  validation,
  showErrors,
  serving,
  highlightMissing,
}: StateProps & { serving: string | null; highlightMissing?: boolean }) {
  return (
    <View style={styles.nutrients}>
      {NUTRIENTS.map((def) => {
        const fieldError = validation.fieldErrors[def.key];
        const isMissingRequired = fieldError === 'Required';
        const visible = showErrors || (highlightMissing && isMissingRequired) || (!!fieldError && !isMissingRequired);
        return (
          <NutrientRow
            key={def.key}
            def={def}
            serving={serving}
            text={value.values[def.key] ?? ''}
            error={visible ? fieldError : undefined}
            onChangeText={(text) => onChange({ ...value, values: { ...value.values, [def.key]: text } })}
          />
        );
      })}
    </View>
  );
}

function NutrientRow({
  def,
  serving,
  text,
  error,
  onChangeText,
}: {
  def: NutrientDef;
  serving: string | null;
  text: string;
  error?: string;
  onChangeText: (text: string) => void;
}) {
  // Repeat the serving in every label so donors don't enter per-100 g values by mistake (§6.4)
  const label = `${def.label} (${def.unit})${serving ? ` per ${serving}` : ''}`;
  return (
    <View style={styles.nutrientRow}>
      <ThemedText style={styles.nutrientLabel}>{label}</ThemedText>
      <View style={styles.nutrientInputColumn}>
        <NumberInput
          value={text}
          onChangeText={(next) => onChangeText(next.replace(/[^0-9.,]/g, ''))}
          keyboardType={def.decimals === 0 ? 'number-pad' : 'decimal-pad'}
          invalid={!!error}
          style={styles.nutrientInput}
          accessibilityLabel={label}
        />
        {error ? (
          <ThemedText type="small" themeColor="danger">
            {error}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

function NumberInput({
  invalid,
  style,
  keyboardType = 'decimal-pad',
  ...props
}: React.ComponentProps<typeof TextInput> & { invalid?: boolean }) {
  const theme = useTheme();
  return (
    <TextInput
      {...props}
      keyboardType={keyboardType}
      placeholderTextColor={theme.textSecondary}
      style={[
        styles.input,
        { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: invalid ? theme.danger : theme.backgroundSelected },
        style,
      ]}
    />
  );
}

function UnitToggle({ value, invalid, onChange }: { value: ServingUnit | null; invalid: boolean; onChange: (unit: ServingUnit) => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.toggle, { borderColor: invalid ? theme.danger : theme.line }]}>
      {(['g', 'ml'] as const).map((unit) => {
        const selected = value === unit;
        return (
          <Pressable
            key={unit}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(unit)}
            style={[styles.toggleOption, selected && { backgroundColor: theme.primary }]}>
            <ThemedText type="smallBold" style={{ color: selected ? theme.onPrimary : theme.text }}>
              {unit === 'ml' ? 'mL' : 'g'}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

function Badge({ required }: { required: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.badge, required ? { backgroundColor: theme.primary } : { borderColor: theme.line, borderWidth: 1 }]}>
      <ThemedText type="smallBold" style={[styles.badgeText, { color: required ? theme.onPrimary : theme.textSecondary }]}>
        {required ? 'Required' : 'Optional'}
      </ThemedText>
    </View>
  );
}

function Notice({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.notice, { backgroundColor: theme.backgroundElement, borderLeftColor: theme.primary }]}>
      <ThemedText type="small">{text}</ThemedText>
    </View>
  );
}

function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}>
      <ThemedText type="smallBold" themeColor="primary">
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  emptyState: {
    gap: Spacing.three,
    alignItems: 'flex-start',
  },
  state: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  servingBox: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: 12,
  },
  servingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  measure: {
    flex: 1,
    minWidth: 90,
  },
  amount: {
    width: 80,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.two + Spacing.one,
    fontFamily: BrandFonts.regular,
    fontSize: 16,
  },
  toggle: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderRadius: 8,
    overflow: 'hidden',
  },
  toggleOption: {
    minWidth: 48,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nutrients: {
    gap: Spacing.two,
  },
  nutrientRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  nutrientLabel: {
    flex: 1,
    paddingTop: 10,
    fontSize: 15,
    lineHeight: 20,
  },
  nutrientInputColumn: {
    width: 110,
    gap: 2,
  },
  nutrientInput: {
    textAlign: 'right',
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
  },
  notice: {
    borderLeftWidth: 4,
    borderRadius: 6,
    padding: Spacing.two + Spacing.one,
  },
});
