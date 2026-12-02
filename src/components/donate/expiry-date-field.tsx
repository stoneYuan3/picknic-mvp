import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Feather } from '@react-native-vector-icons/feather';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';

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

function toDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Native date picker; the earliest selectable day is today in campus time (spec §5.4)
export function ExpiryDateField({ value, onChange, invalid }: ExpiryDateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const today = campusToday();

  function handleChange(event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'set' && date) onChange(toValue(date));
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen((o) => !o)}
        accessibilityLabel={value ? `Best-before date, ${value}` : 'Choose the best-before date'}
        style={[fieldBox(theme, invalid), styles.trigger]}>
        <ThemedText themeColor={value ? 'text' : 'textSecondary'}>{value ?? 'yyyy-mm-dd'}</ThemedText>
        <Feather name="calendar" size={18} color={theme.textSecondary} />
      </Pressable>
      {open ? (
        <DateTimePicker
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          value={toDate(value ?? today)}
          minimumDate={toDate(today)}
          onChange={handleChange}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
});
