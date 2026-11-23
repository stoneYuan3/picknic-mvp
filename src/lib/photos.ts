// Capture a donation photo and shrink it before it is stored (frontend spec §5.3):
// longest side 1280 px, JPEG at ~0.8. Re-encoding drops EXIF, including location data.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { savePhoto } from '@/lib/local-db';

const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.8;

export type PhotoSource = 'camera' | 'library';

export class PhotoPermissionError extends Error {}

async function pick(source: PhotoSource): Promise<ImagePicker.ImagePickerAsset | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };

  if (source === 'camera') {
    if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) throw new PhotoPermissionError('Allow camera access to take a photo.');
    }
    const result = await ImagePicker.launchCameraAsync(options);
    return result.canceled ? null : result.assets[0];
  }

  const result = await ImagePicker.launchImageLibraryAsync(options);
  return result.canceled ? null : result.assets[0];
}

// Returns the stored photo's ref, or null if the donor cancelled
export async function capturePhoto(source: PhotoSource): Promise<string | null> {
  const asset = await pick(source);
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  const longest = Math.max(asset.width, asset.height);
  if (longest > MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });

  return savePhoto(result.uri);
}
