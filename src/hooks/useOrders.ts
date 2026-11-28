import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { fetchOrders, markPickedUp, placeOrder } from '../lib/orders';
import type { CartItem, Order, PaymentInput } from '../types';

export function useOrders(userId?: string) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) {
      setOrders([]);
      return;
    }
    setLoading(true);
    try {
      setOrders(await fetchOrders());
    } catch (e) {
      console.warn('Failed to load orders', e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Staff move orders through preparing/ready, so listen for changes via Realtime
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`orders:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'sweetbrew', table: 'orders', filter: `customer_id=eq.${userId}` },
        () => {
          // Staff change status and payment together, so just reload the list
          refresh();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  const place = useCallback(
    async (items: CartItem[], total: number, prepMs: number, payment: PaymentInput) => {
      const order = await placeOrder(items, total, prepMs, payment);
      setOrders((prev) => [order, ...prev]);
      return order;
    },
    [],
  );

  const pickUp = useCallback(
    async (id: string) => {
      try {
        await markPickedUp(id);
        await refresh(); // server decides if it was allowed
      } catch (e) {
        console.warn('Failed to mark picked up', e);
      }
    },
    [refresh],
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled'),
    [orders],
  );
  const pastOrders = useMemo(
    () => orders.filter((o) => o.status === 'completed' || o.status === 'cancelled'),
    [orders],
  );
  const hasReady = useMemo(() => orders.some((o) => o.status === 'ready'), [orders]);

  return { activeOrders, pastOrders, hasReady, loading, refresh, place, pickUp };
}

