/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

// PickNic palette from the UI overhaul (#doc/assets/new-ui, new-ui-examples). Light only for now: `dark` points at
// the same colours so every useTheme() caller keeps working; give it its own palette once one is designed.
const palette = {
  text: '#1A1A1A',
  textSecondary: '#5C5C5C',
  background: '#FFFBF4', // cream
  backgroundElement: '#F3EDE2',
  backgroundSelected: '#E6DED0',
  surface: '#FFFFFF',
  line: '#E6DED0',
  primary: '#61B9B0', // teal: buttons, nav bar, dashed frames
  onPrimary: '#1A1A1A', // black on teal, as in the mockups
  primaryText: '#2F7D75', // teal for text and links; #61B9B0 on cream is too faint to read (~2.3:1)
  navActive: '#00254A', // navy: active nav icon and label
  accent: '#F3C14E', // yellow: mascot speech bubbles, Request button
  accentSoft: '#FFD36B', // warm yellow: the "Your donation" banner
  accentOrange: '#C9661C', // orange: vote counts in the vote dialogs (darkened from the mockup's #E8862E to read on cream)
  inputFill: '#A9DCD6',
  primarySoft: '#E3F7F5', // light teal fill: compact photo frames, "+ Share Another Item"
  photoPlaceholder: '#E8F4F0', // light teal behind the mascot on food types without a photo
  danger: '#B3261E',
  fieldLabel: '#374151', // slate: labels above input fields
};

export const Colors = {
  light: palette,
  dark: palette,
} as const;

// Poppins, loaded in src/app/_layout.tsx. Custom fonts need one family per weight.
export const BrandFonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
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

// Bottom nav (components/app-tabs.tsx): bar height, and how far the active tab's bump rises above it. Scrolling
// tab content adds NavBumpOverhang of bottom padding so its last row can scroll clear of the bump.
export const NavBarHeight = 66;
export const NavBumpOverhang = 43;
// Clearance below the bar for the iPhone home indicator when the installed PWA reports no safe area (Home.png:
// ~90pt bar = NavBarHeight + this). See hooks/use-nav-bottom-inset.ts.
export const HomeIndicatorInset = 24;
export const MaxContentWidth = 480;
