import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase'; // adjust if your client lives elsewhere
import { MENU_ITEMS } from '../data/menu'; // use the real filename inside src/data/
import type { Drink } from '../types';

interface MenuRow {
  id: string;
  name: string;
  category: string;
  base_price: number | string;
  price_type: 'Fixed' | 'Starting from';
  description: string;
  image_url: string | null;
  available: boolean;
}

const toDrink = (r: MenuRow): Drink => ({
  id: r.id,
  name: r.name,
  category: r.category,
  basePrice: Number(r.base_price),
  priceType: r.price_type,
  description: r.description,
  image: r.image_url ?? '',
  available: r.available,
});

/**
 * Fetches the menu from sweetbrew.menu_items.
 * Starts with the bundled MENU_ITEMS so the screen is never empty, then swaps in live data.
 * If the fetch errors (or returns nothing, e.g. RLS/exposed-schema misconfig), the bundled
 * menu stays in place.
 */
export function useMenu() {
  const [items, setItems] = useState<Drink[]>(MENU_ITEMS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false); // true once real Supabase data is showing
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .schema('sweetbrew')
      .from('menu_items')
      .select('id,name,category,base_price,price_type,description,image_url,available')
      .eq('available', true)
      .order('sort_order', { ascending: true });

    if (!alive.current) return;

    if (err) {
      setError(err.message);
      setLive(false);
      if (__DEV__) console.warn('[useMenu] fetch failed, using bundled menu:', err.message);
    } else if (!data || data.length === 0) {
      // PostgREST returns [] (not an error) when RLS blocks you or the table is empty
      setError('Menu came back empty');
      setLive(false);
      if (__DEV__) console.warn('[useMenu] 0 rows returned, using bundled menu');
    } else {
      setItems((data as MenuRow[]).map(toDrink));
      setError(null);
      setLive(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    alive.current = true;
    refresh();
    return () => {
      alive.current = false;
    };
  }, [refresh]);

  return { items, loading, error, live, refresh };
}