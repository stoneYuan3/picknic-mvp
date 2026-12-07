import { Feather } from '@react-native-vector-icons/feather';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useVoiceInput } from '@/hooks/use-voice-input';

const SEARCH_FILL = '#61B9B0BD'; // translucent teal, from Figma (ui-fix 2026-12-07)

type SearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
};

// Pill-shaped light-teal search box with a magnifier and, where the browser supports it, a mic for voice search
// (draft-2 Donation.png). Used by the Vote and Donation tabs and the food type picker.
export function SearchField({ value, onChangeText, placeholder = 'Search' }: SearchFieldProps) {
  const theme = useTheme();
  const voice = useVoiceInput();

  return (
    <View style={[styles.search, { backgroundColor: SEARCH_FILL }]}>
      <Feather name="search" size={20} color={theme.text} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={voice.listening ? 'Listening…' : placeholder}
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, { color: theme.text }]}
      />
      {voice.supported ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={voice.listening ? 'Stop voice search' : 'Search by voice'}
          accessibilityState={{ busy: voice.listening }}
          onPress={() => (voice.listening ? voice.stop() : voice.start(onChangeText))}
          hitSlop={8}
          style={({ pressed }) => [styles.mic, pressed && styles.pressed]}>
          <Feather name="mic" size={20} color={voice.listening ? theme.primaryText : theme.text} />
        </Pressable>
      ) : null}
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
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)', // the light rim in the mockup
    boxShadow: '0 3px 8px rgba(0, 0, 0, 0.1)',
  },
  input: {
    flex: 1,
    minWidth: 0, // a web <input> won't shrink below ~20 characters otherwise, pushing the mic off the pill
    paddingVertical: Spacing.two,
    fontFamily: BrandFonts.regular,
    fontSize: 16,
  },
  mic: {
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.7,
  },
});
