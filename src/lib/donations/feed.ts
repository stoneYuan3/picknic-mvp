// Reading donations back: the Fridge feed list and one donation's details (RLS: any logged-in user can read).
import { campusToday, isBeforeCampusToday } from '@/lib/campus-date';
import type { PhotoKind } from '@/lib/donations/types';
import type { NutrientKey } from '@/lib/nutrition';
import { supabase } from '@/lib/supabase';

const PHOTO_BUCKET = 'donation-photos';
const FEED_LIMIT = 200;

export type DonationPhoto = { kind: PhotoKind; path: string; sort_order: number };

export type FeedItem = {
  id: string;
  item_name: string;
  donated_at: string;
  expires_on?: string; // YYYY-MM-DD; optional because feed copies saved before Home's Quick Pick don't have it
  firstName: string | null; // donor's first name; null if they deleted their account (or a feed copy saved before names)
  photo_path: string | null; // first food photo
};

export type StoredNutrition = Partial<Record<NutrientKey, number | null>> & {
  source: 'open_food_facts' | 'manual';
  serving_size: string | null;
  serving_quantity: number | null;
  serving_quantity_unit: 'g' | 'ml' | null;
};

export type DonationDetail = {
  id: string;
  item_name: string;
  donated_at: string;
  expires_on: string;
  barcode: string | null;
  firstName: string | null;
  food_type_name: string | null;
  photos: DonationPhoto[];
  // Entered by the donor in earlier variations (v1/v2); v3 donations have none
  allergens: { code: string; label: string }[];
  nutrition: StoredNutrition | null;
};

type One<T> = T | T[] | null;
const one = <T>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

export function firstFoodPhoto(photos: DonationPhoto[]): string | null {
  return photos.filter((p) => p.kind === 'food').sort((a, b) => a.sort_order - b.sort_order)[0]?.path ?? null;
}

// Items donated longer ago than this are assumed taken. Same rule as the nightly photo cleanup
// (purgeable_donation_photos in supabase/migrations/20261129120000_donation_cleanup.sql)
export const FEED_MAX_AGE_MONTHS = 2;

function feedCutoff(): Date {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - FEED_MAX_AGE_MONTHS);
  return cutoff;
}

// No longer in the fridge: expired, or donated more than FEED_MAX_AGE_MONTHS ago. Its photos are deleted overnight.
export function isUnlisted(donation: { expires_on: string; donated_at: string }): boolean {
  return (!!donation.expires_on && isBeforeCampusToday(donation.expires_on)) || new Date(donation.donated_at) < feedCutoff();
}

// Expired (App Context) and long-gone items are unpublished from the feed; newest first
export async function fetchFeed(): Promise<FeedItem[] | null> {
  const { data, error } = await supabase
    .from('donations')
    .select('id, item_name, donated_at, expires_on, donor:profiles(first_name), donation_photos(kind, path, sort_order)')
    .gte('expires_on', campusToday())
    .gte('donated_at', feedCutoff().toISOString())
    .order('donated_at', { ascending: false })
    .limit(FEED_LIMIT);
  if (error || !data) return null;
  return data.map((row) => ({
    id: row.id,
    item_name: row.item_name,
    donated_at: row.donated_at,
    expires_on: row.expires_on,
    firstName: one(row.donor as One<{ first_name: string }>)?.first_name ?? null,
    photo_path: firstFoodPhoto(row.donation_photos as DonationPhoto[]),
  }));
}

// undefined = couldn't load (offline/error); null = no such donation
export async function fetchDonation(id: string): Promise<DonationDetail | null | undefined> {
  const { data, error } = await supabase
    .from('donations')
    .select(
      'id, item_name, donated_at, expires_on, barcode, donor:profiles(first_name), food_type(name), ' +
        'donation_photos(kind, path, sort_order), donation_allergens(allergens(code, label, sort_order)), nutrition_facts(*)',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) return undefined;
  if (!data) return null;
  const row = data as unknown as {
    id: string;
    item_name: string;
    donated_at: string;
    expires_on: string;
    barcode: string | null;
    donor: One<{ first_name: string }>;
    food_type: One<{ name: string }>;
    donation_photos: DonationPhoto[];
    donation_allergens: { allergens: One<{ code: string; label: string; sort_order: number }> }[];
    nutrition_facts: One<StoredNutrition>;
  };
  const nutrition = one(row.nutrition_facts);
  return {
    id: row.id,
    item_name: row.item_name,
    donated_at: row.donated_at,
    expires_on: row.expires_on,
    barcode: row.barcode,
    firstName: one(row.donor)?.first_name ?? null,
    food_type_name: one(row.food_type)?.name ?? null,
    photos: [...row.donation_photos].sort((a, b) => a.sort_order - b.sort_order),
    allergens: row.donation_allergens
      .map((a) => one(a.allergens))
      .filter((a): a is { code: string; label: string; sort_order: number } => !!a)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(({ code, label }) => ({ code, label })),
    // Postgres numeric columns arrive as strings or numbers; normalise to numbers
    nutrition: nutrition ? normaliseNumbers(nutrition) : null,
  };
}

function normaliseNumbers(row: StoredNutrition): StoredNutrition {
  const out: Record<string, unknown> = { ...row };
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === 'string' && /_100g$|^serving_quantity$/.test(key)) out[key] = Number(value);
  }
  return out as StoredNutrition;
}

// The photo bucket is private: one call signs every path (valid 1 hour). Offline, each path gets an unsigned
// URL instead – never valid on the server, but the service worker (web) and expo-image (native) answer it
// from their caches, which are keyed by path.
export async function signPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths)];
  const urls: Record<string, string> = Object.fromEntries(unique.map((path) => [path, unsignedPhotoUrl(path)]));
  if (unique.length === 0) return urls;
  try {
    const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(unique, 3600);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
    }
  } catch {
    // offline: keep the unsigned (cache-only) URLs
  }
  return urls;
}

export function unsignedPhotoUrl(path: string): string {
  return `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/sign/${PHOTO_BUCKET}/${path}`;
}
