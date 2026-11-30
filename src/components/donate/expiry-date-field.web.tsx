import { useTheme } from '@/hooks/use-theme';
import { BrandFonts } from '@/constants/theme';
import { campusToday } from '@/lib/campus-date';

type ExpiryDateFieldProps = {
  value: string | null; // YYYY-MM-DD
  onChange: (value: string) => void;
  invalid?: boolean;
};

// Web: the browser's native date picker; the earliest selectable day is today in campus time (spec §5.4)
export function ExpiryDateField({ value, onChange, invalid }: ExpiryDateFieldProps) {
  const theme = useTheme();

  return (
    <input
      type="date"
      aria-label="Expiry date"
      aria-invalid={invalid || undefined}
      min={campusToday()}
      value={value ?? ''}
      onChange={(event) => {
        if (event.target.value) onChange(event.target.value);
      }}
      style={{
        minHeight: 52,
        padding: '0 24px',
        borderRadius: 999,
        border: `1.5px solid ${invalid ? theme.danger : theme.inputFill}`,
        background: theme.inputFill,
        color: theme.text,
        fontFamily: BrandFonts.regular,
        fontSize: 16,
        colorScheme: 'light dark',
      }}
    />
  );
}
