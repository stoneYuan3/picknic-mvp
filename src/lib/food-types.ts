// Custom food types ("Request" on the Vote and Donation tabs): rules, labels and creating one.
// Plan: #doc/claude-plans/custom-food-types.md
import { randomUUID } from 'expo-crypto';

import type { FoodType } from '@/hooks/use-food-catalog';
import { isNetworkError, type ErrorLike } from '@/lib/errors';
import { deletePhoto, getPhotoBody } from '@/lib/local-db';
import { supabase } from '@/lib/supabase';

export type Dietary = NonNullable<FoodType['dietary']>;

export const DIETARY_LABELS: Record<Dietary, string> = {
  plant_based: 'Plant Based',
  contains_animal_product: 'Contains Animal Product',
};

// Same as food_type.donation_standard's column default (migration 20261129180000_voting.sql)
export const DEFAULT_DONATION_STANDARD = 'Unopened, sealed and before the best-before date';

// Kept in sync with the checks in migration 20261201120000_custom_food_types.sql
export const NAME_MAX = 40;
export const STANDARD_MAX = 200;

const FOOD_TYPE_PHOTOS_BUCKET = 'food-type-photos';

export type FoodTypeInput = {
  name: string;
  categoryId: string | null;
  dietary: Dietary | null;
  donationStandard: string;
};

export type FoodTypeErrors = Partial<Record<'name' | 'category' | 'dietary' | 'donationStandard', string>>;

const normalize = (name: string) => name.trim().toLowerCase();

export function foodTypeErrors(input: FoodTypeInput, existing: FoodType[]): FoodTypeErrors {
  const errors: FoodTypeErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Enter a name for the food type.';
  else if (name.length > NAME_MAX) errors.name = `Use ${NAME_MAX} characters or fewer.`;
  else if (existing.some((t) => normalize(t.name) === normalize(name))) errors.name = 'That food type already exists.';
  if (!input.categoryId) errors.category = 'Choose a category.';
  if (!input.dietary) errors.dietary = 'Choose one.';
  const standard = input.donationStandard.trim();
  if (!standard) errors.donationStandard = 'Describe what can be donated.';
  else if (standard.length > STANDARD_MAX) errors.donationStandard = `Use ${STANDARD_MAX} characters or fewer.`;
  return errors;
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
    dietary: input.dietary,
    donation_standard: input.donationStandard.trim(),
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
