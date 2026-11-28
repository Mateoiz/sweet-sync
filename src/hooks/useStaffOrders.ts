import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import { supabase } from '../lib/supabase';
import {
  confirmPickup,
  deleteReceipt,
  fetchStaffOrders,
  markReady,
  reviewPayment,
  startCounterOrder,
  type StaffOrder,
} from '../lib/staff';

const POLL_MS = 30_000; // safety net in case a realtime message is missed
const DEBOUNCE_MS = 300;

function messageOf(e: unknown): string {
  const m = e instanceof Error ? e.message : (e as { message?: string } | null)?.message;
  if (!m) return 'Something went wrong. Try again.';
  if (m.includes('already handled') || m.includes('not found')) {
    return 'That order was already updated. The list has been refreshed.';
  }
  if (m.includes('Not allowed')) return 'This account is not allowed to do that.';
  return m;
}

export function useStaffOrders() {
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
const alive = useRef(true);
  const ordersRef = useRef<StaffOrder[]>([]);
  const seenPending = useRef<Set<string> | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchStaffOrders();
      if (!alive.current) return;
      ordersRef.current = next;
      setOrders(next);
      // Buzz when a new order shows up (not on the first load)
      const pendingIds = new Set(next.filter((o) => o.status === 'pending').map((o) => o.id));
      if (seenPending.current) {
        for (const id of pendingIds) {
          if (!seenPending.current.has(id)) {
            Vibration.vibrate([0, 250, 150, 250]);
            break;
          }
        }
      }
      seenPending.current = pendingIds;
      setError(null);
    } catch (e) {
      if (alive.current) setError(messageOf(e));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    refresh();

    const scheduleRefresh = () => {
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(refresh, DEBOUNCE_MS);
    };

    const channel = supabase
      .channel('staff-orders')
      .on('postgres_changes', { event: '*', schema: 'sweetbrew', table: 'orders' }, scheduleRefresh)
      .subscribe();
    const poll = setInterval(refresh, POLL_MS);

    return () => {
      alive.current = false;
      if (debounce.current) clearTimeout(debounce.current);
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  const run = useCallback(
    async (id: string, action: (id: string) => Promise<void>) => {
      setBusyId(id);
      setError(null);
      try {
        await action(id);
      } catch (e) {
        setError(messageOf(e));
      } finally {
        await refresh();
        if (alive.current) setBusyId(null);
      }
    },
    [refresh],
  );

const approve = useCallback((id: string) => run(id, (i) => reviewPayment(i, true)), [run]);

  const reject = useCallback(
    (id: string) =>
      run(id, async (i) => {
        const receiptUrl = ordersRef.current.find((o) => o.id === i)?.paymentReceiptUrl;
        await reviewPayment(i, false);
        deleteReceipt(receiptUrl).catch(() => {});
      }),
    [run],
  );

  const startCounter = useCallback((id: string) => run(id, startCounterOrder), [run]);
  const setReady = useCallback((id: string) => run(id, markReady), [run]);

  const handOver = useCallback(
    (id: string) =>
      run(id, async (i) => {
        const receiptUrl = ordersRef.current.find((o) => o.id === i)?.paymentReceiptUrl;
        await confirmPickup(i);
        deleteReceipt(receiptUrl).catch(() => {});
      }),
    [run],
  );

  const groups = useMemo(
    () => ({
      pending: orders.filter((o) => o.status === 'pending'),
      preparing: orders.filter((o) => o.status === 'preparing'),
      ready: orders.filter((o) => o.status === 'ready'),
    }),
    [orders],
  );

  const dismissError = useCallback(() => setError(null), []);

  return {
    ...groups,
    loading,
    error,
    busyId,
    refresh,
    dismissError,
    approve,
    reject,
    startCounter,
    setReady,
    handOver,
  };
}
