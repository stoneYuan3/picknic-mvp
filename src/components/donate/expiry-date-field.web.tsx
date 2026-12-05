import { Feather } from '@react-native-vector-icons/feather';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { fieldBox } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { campusToday } from '@/lib/campus-date';

type ExpiryDateFieldProps = {
  value: string | null; // YYYY-MM-DD
  onChange: (value: string) => void;
  invalid?: boolean;
};

// Web: looks like the native field (Item Details mockup: pill, grey yyyy-mm-dd, calendar icon). The browser's own
// date input, which iOS Safari draws collapsed and without a placeholder when empty, lies invisible over the whole
// pill, so a tap anywhere opens the system date picker. The earliest selectable day is today in campus time
// (spec §5.4).
export function ExpiryDateField({ value, onChange, invalid }: ExpiryDateFieldProps) {
  const theme = useTheme();

  return (
    <View style={[fieldBox(theme, invalid), styles.field]}>
      <ThemedText themeColor={value ? 'text' : 'textSecondary'}>{value ?? 'yyyy-mm-dd'}</ThemedText>
      <Feather name="calendar" size={18} color={theme.textSecondary} />
      <input
        type="date"
        aria-label={value ? `Best-before date, ${value}` : 'Choose the best-before date'}
        aria-invalid={invalid || undefined}
        min={campusToday()}
        value={value ?? ''}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value);
        }}
        onClick={(event) => {
          // Desktop browsers otherwise open the picker only from their own small icon
          try {
            event.currentTarget.showPicker?.();
          } catch {
            // already open, or not allowed here: the browser's default behaviour applies
          }
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0, // not display: none, so the tap still reaches it on iOS
          border: 'none',
          padding: 0,
          margin: 0,
          cursor: 'pointer',
          fontSize: 16, // iOS zooms into inputs under 16px
          colorScheme: 'light',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    overflow: 'hidden',
  },
});
