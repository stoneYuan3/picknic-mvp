import { Feather } from '@react-native-vector-icons/feather';
import { StyleSheet, TextInput, View } from 'react-native';

import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
};

// Pill-shaped light-teal search box with a magnifier (vote-page.png); used by the Vote page and the food type picker
export function SearchField({ value, onChangeText, placeholder = 'Search' }: SearchFieldProps) {
  const theme = useTheme();

  return (
    <View style={[styles.search, { backgroundColor: theme.inputFill }]}>
      <Feather name="search" size={20} color={theme.text} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, { color: theme.text }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 52,
    paddingHorizontal: Spacing.four,
    borderRadius: 999,
  },
  input: {
    flex: 1,
    paddingVertical: Spacing.two,
    fontFamily: BrandFonts.regular,
    fontSize: 16,
  },
});
