// Custom food types ("Request" on the Vote and Donation tabs): rules, labels and creating one.
// Plan: #doc/claude-plans/custom-food-types.md
import { randomUUID } from 'expo-crypto';

import type { FoodType } from '@/hooks/use-food-catalog';
import { isNetworkError, type ErrorLike } from '@/lib/errors';
import { deletePhoto, getPhotoBody } from '@/lib/local-db';
import { supabase } from '@/lib/supabase';

// Same as food_type.donation_standard's column default (migration 20261129180000_voting.sql)
export const DEFAULT_DONATION_STANDARD = 'Unopened, sealed and before the best-before date';

// Kept in sync with the checks in migration 20261201120000_custom_food_types.sql
export const NAME_MAX = 40;
export const STANDARD_MAX = 200;
// Kept in sync with the checks in migration 20261204090000_food_catalog_v2.sql
export const PACK_SIZE_MAX = 40;
export const CALORIES_MAX = 5000;

const FOOD_TYPE_PHOTOS_BUCKET = 'food-type-photos';

export type FoodTypeInput = {
  name: string;
  categoryId: string | null;
  donationStandard: string;
  packageSize: string; // optional: '' = not given
  calories: string; // optional, as typed: '' = not given
};

export type FoodTypeErrors = Partial<Record<'name' | 'category' | 'donationStandard' | 'packageSize' | 'calories', string>>;

const normalize = (name: string) => name.trim().toLowerCase();

export function foodTypeErrors(input: FoodTypeInput, existing: FoodType[]): FoodTypeErrors {
  const errors: FoodTypeErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Enter a name for the food type.';
  else if (name.length > NAME_MAX) errors.name = `Use ${NAME_MAX} characters or fewer.`;
  else if (existing.some((t) => normalize(t.name) === normalize(name))) errors.name = 'That food type already exists.';
  if (!input.categoryId) errors.category = 'Choose a category.';
  const standard = input.donationStandard.trim();
  if (!standard) errors.donationStandard = 'Describe what can be donated.';
  else if (standard.length > STANDARD_MAX) errors.donationStandard = `Use ${STANDARD_MAX} characters or fewer.`;
  if (input.packageSize.trim().length > PACK_SIZE_MAX) errors.packageSize = `Use ${PACK_SIZE_MAX} characters or fewer.`;
  const calories = input.calories.trim();
  if (calories && parseCalories(calories) === null) errors.calories = `Enter a whole number from 0 to ${CALORIES_MAX}.`;
  return errors;
}

// '' or not a whole number in range → null
export function parseCalories(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const calories = Number(trimmed);
  return calories <= CALORIES_MAX ? calories : null;
}

export class FoodTypeError extends Error {}

// Uploads the photo, then creates the row; needs internet. Returns the new type's id and photo path. Throws
// FoodTypeError with a message to show. The local photo is deleted once it's uploaded.
export async function createFoodType(
  input: FoodTypeInput & { photoRef: string },
): Promise<{ id: string; photoPath: string }> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new FoodTypeError('Please log in again.');

  const body = await getPhotoBody(input.photoRef);
  if (!body) throw new FoodTypeError('The photo is missing. Please take it again.');

  const id = randomUUID();
  const path = `custom/${userId}/${id}.jpg`;
  const storage = supabase.storage.from(FOOD_TYPE_PHOTOS_BUCKET);
  const upload = await storage.upload(path, body, { contentType: 'image/jpeg' });
  if (upload.error) throw new FoodTypeError(friendlyMessage(upload.error as ErrorLike));

  const { error } = await supabase.from('food_type').insert({
    id,
    name: input.name.trim(),
    category_id: input.categoryId,
    donation_standard: input.donationStandard.trim(),
    package_size: input.packageSize.trim() || null,
    calories: parseCalories(input.calories),
    photo_path: path,
    created_by: userId,
  });
  if (error) {
    void storage.remove([path]);
    throw new FoodTypeError(friendlyMessage(error as ErrorLike));
  }

  void deletePhoto(input.photoRef);
  return { id, photoPath: path };
}

function friendlyMessage(error: ErrorLike): string {
  if (isNetworkError(error)) return 'You’re offline. Adding a food type needs internet. Your entries are kept here.';
  if (error.code === '23505') return 'That food type already exists.';
  return 'Couldn’t add the food type. Please try again.';
}
