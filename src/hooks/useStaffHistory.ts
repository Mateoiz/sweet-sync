import { useCallback, useEffect, useRef, useState } from 'react';
import { HISTORY_PAGE, fetchStaffHistory, type StaffOrder } from '../lib/staff';

function messageOf(e: unknown): string {
  const m = e instanceof Error ? e.message : (e as { message?: string } | null)?.message;
  return m || "Couldn't load the order history. Pull down to try again.";
}

/** Finished orders, newest first. Loads on mount, then more as you scroll. */
export function useStaffHistory() {
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const alive = useRef(true);
  const busy = useRef(false);
  const ordersRef = useRef<StaffOrder[]>([]);
  ordersRef.current = orders;

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    try {
      const page = await fetchStaffHistory();
      if (!alive.current) return;
      setOrders(page);
      setHasMore(page.length === HISTORY_PAGE);
    } catch (e) {
      if (alive.current) setError(messageOf(e));
    } finally {
      busy.current = false;
      if (alive.current) setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (busy.current || !hasMore) return;
    const current = ordersRef.current;
    if (current.length === 0) return;
    busy.current = true;
    setLoadingMore(true);
    try {
      const oldest = current[current.length - 1].createdAt;
      const page = await fetchStaffHistory(oldest);
      if (!alive.current) return;
      setOrders((prev) => [...prev, ...page]);
      setHasMore(page.length === HISTORY_PAGE);
    } catch (e) {
      if (alive.current) setError(messageOf(e));
    } finally {
      busy.current = false;
      if (alive.current) setLoadingMore(false);
    }
  }, [hasMore]);

  useEffect(() => {
    alive.current = true;
    refresh();
    return () => {
      alive.current = false;
    };
  }, [refresh]);

  return { orders, loading, loadingMore, hasMore, error, refresh, loadMore };
}