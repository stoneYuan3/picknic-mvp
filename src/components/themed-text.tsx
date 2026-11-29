import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { BrandFonts, Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  const color = theme[themeColor ?? (type === 'linkPrimary' ? 'primaryText' : 'text')];
  return <Text style={[{ color }, styles[type], style]} {...rest} />;
}

// Weights come from the font family (BrandFonts), not fontWeight, so custom fonts render correctly
const styles = StyleSheet.create({
  small: {
    fontFamily: BrandFonts.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  smallBold: {
    fontFamily: BrandFonts.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  default: {
    fontFamily: BrandFonts.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.24,
  },
  subtitle: {
    fontFamily: BrandFonts.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.22,
  },
  link: {
    fontFamily: BrandFonts.regular,
    lineHeight: 30,
    fontSize: 14,
  },
  linkPrimary: {
    fontFamily: BrandFonts.medium,
    lineHeight: 30,
    fontSize: 14,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
