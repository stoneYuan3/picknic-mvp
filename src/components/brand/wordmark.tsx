import { Image } from 'expo-image';

const WORDMARK = require('@/assets/images/ui/picknic-logo-text.png');
const ASPECT = 252 / 67; // source image size

// The "picknic" wordmark (teal "pick", plum "nic")
export function Wordmark({ width = 160 }: { width?: number }) {
  return (
    <Image
      source={WORDMARK}
      style={{ width, height: width / ASPECT }}
      contentFit="contain"
      accessibilityRole="image"
      accessibilityLabel="Picknic"
    />
  );
}
