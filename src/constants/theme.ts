/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

// Tokens from #doc/prototype-ref.html (bg, surf, ink, mute, line, soft, brand)
export const Colors = {
  light: {
    text: '#1A1A18',
    background: '#F5F5F2',
    backgroundElement: '#E9E9E3',
    backgroundSelected: '#D9D9D2',
    textSecondary: '#62625C',
    surface: '#FFFFFF',
    line: '#D9D9D2',
    primary: '#1F5A3A',
    onPrimary: '#FFFFFF',
    danger: '#B3261E',
  },
  dark: {
    text: '#ECECE6',
    background: '#121211',
    backgroundElement: '#262623',
    backgroundSelected: '#32322E',
    textSecondary: '#A3A39B',
    surface: '#1C1C1A',
    line: '#32322E',
    primary: '#8FD1A5',
    onPrimary: '#0D1F14',
    danger: '#FF9B8A',
  },
} as const;

// Familjen Grotesk, loaded in src/app/_layout.tsx. Custom fonts need one family per weight.
export const BrandFonts = {
  regular: 'FamiljenGrotesk_400Regular',
  medium: 'FamiljenGrotesk_500Medium',
  semiBold: 'FamiljenGrotesk_600SemiBold',
  bold: 'FamiljenGrotesk_700Bold',
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 480;
