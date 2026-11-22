import { useEffect, useState } from 'react';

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
};

type CatalogState = {
  categories: FoodCategory[];
  foodTypes: FoodType[];
  loading: boolean;
  error: string | null;
};

// Food categories and types from Supabase (RLS: readable by any logged-in user).
// Types come back sorted A–Z; switch the order to vote count once voting exists.
async function fetchCatalog(): Promise<CatalogState> {
  const [categoriesRes, typesRes] = await Promise.all([
    supabase.from('food_category').select('id, name, require_nutritions').order('name'),
    supabase.from('food_type').select('id, name, photo_path, category_id, is_official').order('name'),
  ]);

  const error = categoriesRes.error ?? typesRes.error;
  return {
    categories: categoriesRes.data ?? [],
    foodTypes: typesRes.data ?? [],
    loading: false,
    error: error ? "Couldn't load food types. Check your connection and try again." : null,
  };
}

// TODO(donate-form phase): cache on the device so the list works offline at the fridge.
export function useFoodCatalog() {
  const [state, setState] = useState<CatalogState>({
    categories: [],
    foodTypes: [],
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchCatalog().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function reload() {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setAttempt((n) => n + 1);
  }

  return { ...state, reload };
}
