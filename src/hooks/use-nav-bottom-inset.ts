import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeIndicatorInset } from '@/constants/theme';

// Installed on an iPhone with a home indicator (Face ID models are at least 812pt tall). The PWA has no
// viewport-fit=cover, so iOS reports a 0 bottom safe area there although the page runs under the indicator.
const isIOSStandaloneWithIndicator =
  Platform.OS === 'web' &&
  typeof navigator !== 'undefined' &&
  (navigator as Navigator & { standalone?: boolean }).standalone === true &&
  typeof screen !== 'undefined' &&
  Math.max(screen.height, screen.width) >= 812;

// Space below the bottom nav: the safe area, or the home indicator's clearance where iOS reports none
export function useNavBottomInset(): number {
  const { bottom } = useSafeAreaInsets();
  return bottom === 0 && isIOSStandaloneWithIndicator ? HomeIndicatorInset : bottom;
}
