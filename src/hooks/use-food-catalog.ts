import { useEffect, useState } from 'react';

import { getKV, setKV } from '@/lib/local-db';
import { supabase } from '@/lib/supabase';

export type FoodCategory = {
  id: string;
  name: string;
  require_nutritions: boolean;
};

export type FoodType = {
  id: string;
  name: string;
  photo_path: string | null;
  category_id: string;
  is_official: boolean;
  // Food type page details; optional because catalogs cached on the device before they existed don't have them.
  // calories: one serving; package_size: a typical package (food catalogue v2, optional for custom types).
  donation_standard?: string;
  calories?: number | null;
  package_size?: string | null;
};

export type Allergen = {
  code: string;
  label: string;
  sort_order: number;
};

type Catalog = {
  categories: FoodCategory[];
  foodTypes: FoodType[];
  allergens: Allergen[];
};

type CatalogState = Catalog & {
  loading: boolean;
  error: string | null;
};

const CACHE_KEY = 'catalog';

// Every mounted catalog reloads when this is called (e.g. after a custom food type is added): the tabs stay
// mounted, so they wouldn't otherwise see the new type
const reloaders = new Set<() => void>();
export function refreshFoodCatalog() {
  reloaders.forEach((reload) => reload());
}

// Categories, food types and allergens from Supabase (RLS: readable by any logged-in user).
// Types come back sorted A–Z, which is also the Vote page's order (voting notes).
async function fetchCatalog(): Promise<Catalog | null> {
  const [categoriesRes, typesRes, allergensRes] = await Promise.all([
    supabase.from('food_category').select('id, name, require_nutritions').order('name'),
    supabase
      .from('food_type')
      .select('id, name, photo_path, category_id, is_official, donation_standard, calories, package_size')
      .eq('hidden', false) // a type can still be switched off by hand (food_type.hidden)
      .order('name'),
    supabase.from('allergens').select('code, label, sort_order').order('sort_order'),
  ]);
  if (categoriesRes.error || typesRes.error || allergensRes.error) return null;
  return {
    categories: categoriesRes.data,
    foodTypes: typesRes.data,
    allergens: allergensRes.data,
  };
}

// Categories that have at least one visible food type: for the Vote and Donation chips, so hiding every type in a
// category doesn't leave an empty chip. Requesting a type still offers every category.
export function categoriesWithTypes(categories: FoodCategory[], foodTypes: FoodType[]): FoodCategory[] {
  const used = new Set(foodTypes.map((t) => t.category_id));
  return categories.filter((c) => used.has(c.id));
}

// Cached on the device and refreshed whenever the app is online (spec §5.2), so the lists work at the fridge
export function useFoodCatalog() {
  const [state, setState] = useState<CatalogState>({
    categories: [],
    foodTypes: [],
    allergens: [],
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getKV<Catalog>(CACHE_KEY).then((cached) => {
      if (!cancelled && cached) setState({ ...cached, loading: false, error: null });
    });

    fetchCatalog().then(async (fresh) => {
      if (cancelled) return;
      if (fresh) {
        setState({ ...fresh, loading: false, error: null });
        await setKV(CACHE_KEY, fresh);
        return;
      }
      // Offline or failed: keep cached lists if we have them, otherwise show the error
      const cached = await getKV<Catalog>(CACHE_KEY);
      if (cancelled) return;
      setState((prev) =>
        cached
          ? { ...cached, loading: false, error: null }
          : { ...prev, loading: false, error: "Couldn't load food types. Check your connection and try again." },
      );
    });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function reload() {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setAttempt((n) => n + 1);
  }

  // Quiet refetch: the lists stay on screen (no loading state) while it runs
  useEffect(() => {
    const refetch = () => setAttempt((n) => n + 1);
    reloaders.add(refetch);
    return () => {
      reloaders.delete(refetch);
    };
  }, []);

  return { ...state, reload };
}
