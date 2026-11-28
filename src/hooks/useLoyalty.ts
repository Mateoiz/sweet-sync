import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export function useLoyalty() {
  const { user } = useAuth();
  const [points, setPoints] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userId = user?.id;

    if (!userId) {
      setPoints(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchPoints() {
      const { data, error } = await supabase
        .schema('sweetbrew')
        .from('profiles')
        .select('loyalty_points')
        .eq('id', userId as string)
        .maybeSingle();

      if (cancelled) return;
      if (error) console.warn('Error fetching points:', error.message);
      setPoints(data?.loyalty_points ?? 0);
      setLoading(false);
    }

    fetchPoints();

    const channel = supabase
   .channel(`points-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'sweetbrew',
          table: 'profiles',
          filter: `id=eq.${userId}`,
        },
        (payload) => {
          const next = (payload.new as { loyalty_points?: number }).loyalty_points;
          if (next !== undefined) setPoints(next);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  return { points, loading };
}