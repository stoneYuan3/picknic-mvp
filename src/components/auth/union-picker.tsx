import { Feather } from '@react-native-vector-icons/feather';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { fieldBox } from '@/components/ui/text-field';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { StudentUnion } from '@/lib/student-unions';

type UnionPickerProps = {
  unions: StudentUnion[] | null; // null while loading
  value: string | null;
  onChange: (id: string) => void;
  error?: string;
};

// Student union dropdown (draft-2 signup/Receiver Sign Up.png, school-list.png): a field-style pill with a caret
// that opens a list under it; the chosen union is outlined in teal
export function UnionPicker({ unions, value, onChange, error }: UnionPickerProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selected = unions?.find((u) => u.id === value) ?? null;

  return (
    <View style={styles.container}>
      <ThemedText themeColor="fieldLabel" style={styles.label}>
        Student union
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Student union"
        accessibilityValue={{ text: selected?.name ?? 'Not selected' }}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={[fieldBox(theme, !!error), styles.trigger]}>
        <ThemedText numberOfLines={1} style={[styles.triggerText, !selected && { color: theme.textSecondary }]}>
          {selected?.name ?? 'Select your student union'}
        </ThemedText>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={22} color={theme.text} />
      </Pressable>

      {open ? (
        <View style={[styles.panel, { backgroundColor: theme.surface, borderColor: theme.primary }]}>
          <ThemedText style={styles.panelTitle}>Select your student union</ThemedText>
          {unions ? (
            <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {unions.map((union) => {
                const isSelected = union.id === value;
                return (
                  <Pressable
                    key={union.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      onChange(union.id);
                      setOpen(false);
                    }}
                    style={[styles.option, isSelected && { borderColor: theme.primary }]}>
                    <ThemedText type={isSelected ? 'default' : 'small'} style={isSelected && styles.optionSelected}>
                      {union.name}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <ActivityIndicator color={theme.primary} style={styles.loading} />
          )}
        </View>
      ) : null}

      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  // Same as TextField's label
  label: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  triggerText: {
    flex: 1,
  },
  panel: {
    borderTopWidth: 3,
    borderRadius: 16,
    paddingTop: Spacing.two,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)',
  },
  panelTitle: {
    fontFamily: BrandFonts.bold,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: Spacing.one,
  },
  list: {
    maxHeight: 260,
  },
  option: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: 'transparent',
  },
  optionSelected: {
    fontFamily: BrandFonts.medium,
  },
  loading: {
    padding: Spacing.three,
  },
});
