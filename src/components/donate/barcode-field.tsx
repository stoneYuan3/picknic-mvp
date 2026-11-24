import { Feather } from '@react-native-vector-icons/feather';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BarcodeScanner } from '@/components/donate/barcode-scanner';
import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { digitsOnly, normalizeBarcode } from '@/lib/barcode';

type BarcodeFieldProps = {
  value: string;
  onChange: (barcode: string) => void;
  invalid?: boolean;
};

// Barcode digits, typed or filled by the camera scanner (decoded on the phone, so it works offline)
export function BarcodeField({ value, onChange, invalid }: BarcodeFieldProps) {
  const theme = useTheme();
  const [scanning, setScanning] = useState(false);

  return (
    <View style={styles.row}>
      <TextInput
        value={value}
        onChangeText={(text) => onChange(digitsOnly(text))}
        onBlur={() => value && onChange(normalizeBarcode(value))}
        placeholder="e.g. 0068100084245"
        placeholderTextColor={theme.textSecondary}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={14}
        accessibilityLabel="Barcode"
        style={[
          styles.input,
          { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: invalid ? theme.danger : theme.backgroundSelected },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scan barcode with the camera"
        onPress={() => setScanning(true)}
        style={({ pressed }) => [styles.scan, { borderColor: theme.line, backgroundColor: theme.surface }, pressed && styles.pressed]}>
        <Feather name="camera" size={18} color={theme.text} />
        <ThemedText type="smallBold">Scan</ThemedText>
      </Pressable>

      <BarcodeScanner
        visible={scanning}
        onScanned={(code) => {
          setScanning(false);
          onChange(normalizeBarcode(code));
        }}
        onCancel={() => setScanning(false)}
        onManual={() => setScanning(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    fontFamily: BrandFonts.regular,
    fontSize: 16,
    letterSpacing: 1,
  },
  scan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderWidth: 1.5,
    borderRadius: 10,
  },
  pressed: {
    opacity: 0.6,
  },
});
