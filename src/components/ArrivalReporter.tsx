// src/components/ArrivalReporter.tsx
import { useEffect, useRef } from 'react';
import { useGeofenceContext } from '../context/GeofenceContext';
import { reportArrival } from '../lib/orders';
import type { Order } from '../types';

const MIN_INTERVAL_MS = 20_000;
const MIN_MOVE_M = 25;

interface Sent {
  at: number;
  distance: number;
  inside: boolean;
}

export default function ArrivalReporter({ activeOrders }: { activeOrders: Order[] }) {
  const { distance, inside } = useGeofenceContext();
  const sent = useRef(new Map<string, Sent>());
  const ordersRef = useRef(activeOrders);
  ordersRef.current = activeOrders;
  const orderKey = activeOrders.map((o) => o.id).join(',');

  useEffect(() => {
    if (distance === null || inside === null) return;
    const now = Date.now();

    for (const o of ordersRef.current) {
      const prev = sent.current.get(o.id);
      const insideChanged = !prev || prev.inside !== inside;
      const movedEnough = !prev || Math.abs(prev.distance - distance) >= MIN_MOVE_M;
      const dueByTime = !prev || now - prev.at >= MIN_INTERVAL_MS;
      if (!insideChanged && !(movedEnough && dueByTime)) continue;

      sent.current.set(o.id, { at: now, distance, inside });
      reportArrival(o.id, distance, inside).catch((e) => console.warn('reportArrival failed', e));
    }
  }, [distance, inside, orderKey]);

  return null;
}