import { Feather } from '@react-native-vector-icons/feather';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { fieldBox } from '@/components/ui/text-field';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { StudentUnion } from '@/lib/student-unions';

type UnionPickerProps = {
  unions: StudentUnion[] | null; // null while loading
  value: string | null;
  onChange: (id: string) => void;
  error?: string;
};

// Student union dropdown (draft-2 signup/Receiver Sign Up.png, school-list.png): a field-style pill with a caret
// that opens the list in a bottom sheet, edge to edge like a native picker (ui-fix-1205); the chosen union is
// outlined in teal. The sheet takes about half the screen and has no dark overlay (ui-fix-1208); a tap above it
// closes it.
export function UnionPicker({ unions, value, onChange, error }: UnionPickerProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close">
          {/* Taps on the sheet itself mustn't close it */}
          <Pressable
            onPress={() => {}}
            style={[
              styles.sheet,
              {
                maxHeight: height * 0.5,
                backgroundColor: theme.surface,
                borderColor: theme.primary,
                paddingBottom: insets.bottom + Spacing.three,
              },
            ]}>
            <View style={styles.sheetInner}>
              <ThemedText style={styles.panelTitle}>Select your student union</ThemedText>
              {unions ? (
                <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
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
          </Pressable>
        </Pressable>
      </Modal>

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
  // Transparent: no dark overlay (ui-fix-1208)
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // Full width, pinned to the bottom, rounded on top only; the teal frame and a soft shadow set it apart from the form
  sheet: {
    width: '100%',
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.12)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: Spacing.three,
  },
  sheetInner: {
    flexShrink: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  list: {
    flexShrink: 1,
  },
  panelTitle: {
    fontFamily: BrandFonts.bold,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: Spacing.one,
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
