import { useEffect, useMemo, useState } from 'react';
import { getStoreStatus } from '../utils/shop';

/**
 * Re-renders the calling component every `intervalMs`.
 * Pass `null` to stop ticking. Only the component that calls this re-renders,
 * so keep it in the smallest component that actually shows the time.
 */
export function useNow(intervalMs: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (intervalMs === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}

/** Re-renders once per minute, right on the minute boundary. */
export function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const t = Date.now();
      id = setTimeout(() => {
        setNow(Date.now());
        schedule();
      }, 60_000 - (t % 60_000) + 50);
    };
    schedule();
    return () => clearTimeout(id);
  }, []);

  return now;
}

/** Current minute + store open/closed status. Updates once a minute. */
export function useStoreStatus() {
  const now = useMinute();
  const status = useMemo(() => getStoreStatus(now), [now]);
  return { now, status };
}
