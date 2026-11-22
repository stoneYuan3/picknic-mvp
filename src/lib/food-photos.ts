import { supabase } from '@/lib/supabase';

const FOOD_TYPE_PHOTOS_BUCKET = 'food-type-photos';

// food_type.photo_path is relative to the public bucket, e.g. "official/oat-milk.svg"
export function foodPhotoUrl(photoPath: string | null): string | null {
  if (!photoPath) return null;
  return supabase.storage.from(FOOD_TYPE_PHOTOS_BUCKET).getPublicUrl(photoPath).data.publicUrl;
}
