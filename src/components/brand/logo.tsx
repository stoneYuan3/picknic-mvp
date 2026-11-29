import { Image } from 'expo-image';

const LOGO = require('@/assets/images/ui/picknic-logo.png');
const ASPECT = 178 / 302; // source image size

// The fridge-basket logo (splash and Welcome)
export function Logo({ height = 220 }: { height?: number }) {
  return (
    <Image
      source={LOGO}
      style={{ width: height * ASPECT, height }}
      contentFit="contain"
      accessibilityIgnoresInvertColors
      accessible={false}
    />
  );
}
