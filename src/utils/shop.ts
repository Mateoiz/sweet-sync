import {
  CLOSE_MIN,
  CLOSING_SOON_MIN,
  DEMO_SPEED,
  OPEN_MIN,
  PREP_BASE_MIN,
  PREP_MAX_MIN,
  PREP_PER_DRINK_MIN,
} from '../constants/config';
import type { Category, Order } from '../types';
import { formatDuration, formatMinuteOfDay } from './time';

/* ---------- Time of day ---------- */

export type Daypart = 'morning' | 'afternoon' | 'evening' | 'night';

export function getDaypart(ts: number): Daypart {
  const h = new Date(ts).getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'afternoon';
  if (h >= 18 && h < 22) return 'evening';
  return 'night';
}

export const GREETINGS: Record<Daypart, string> = {
  morning: 'Good Morning',
  afternoon: 'Good Afternoon',
  evening: 'Good Evening',
  night: 'Good Night',
};

export const SECTION_TITLES: Record<Daypart, string> = {
  morning: 'Morning Boosters',
  afternoon: 'Afternoon Picks',
  evening: 'Evening Treats',
  night: 'Late Night Sips',
};

// Which category gets a "Perfect for now" tag at each time of day
export const SUGGESTED_CATEGORY: Record<Daypart, Category> = {
  morning: 'Espresso Based Drinks (Hot)',
  afternoon: 'Lemonade Series',
  evening: 'Milk Based Drinks (Iced)',
  night: 'Espresso Based Drinks (Hot)',
};

/* ---------- Store hours ---------- */

export type StoreTone = 'open' | 'soon' | 'closed';

export interface StoreStatus {
  open: boolean;
  tone: StoreTone;
  text: string;
}

export function getStoreStatus(ts: number): StoreStatus {
  const d = new Date(ts);
  const mins = d.getHours() * 60 + d.getMinutes();

  if (mins >= OPEN_MIN && mins < CLOSE_MIN) {
    const left = CLOSE_MIN - mins;
    if (left <= CLOSING_SOON_MIN) {
      return { open: true, tone: 'soon', text: `Closing soon • ${formatDuration(left)} left` };
    }
    return { open: true, tone: 'open', text: `Open • until ${formatMinuteOfDay(CLOSE_MIN)}` };
  }

  const until = mins < OPEN_MIN ? OPEN_MIN - mins : 24 * 60 - mins + OPEN_MIN;
  return { open: false, tone: 'closed', text: `Closed • opens in ${formatDuration(until)}` };
}

export const OPENS_AT_LABEL = formatMinuteOfDay(OPEN_MIN);

/* ---------- Pricing & prep ---------- */

export function pointsPerItem(category: Category): number {
return category === 'Toast and Treasures' ? 10 : 5;
}

export function prepMinutes(quantity: number): number {
  return Math.min(PREP_BASE_MIN + PREP_PER_DRINK_MIN * quantity, PREP_MAX_MIN);
}

export function prepMs(quantity: number): number {
  return (prepMinutes(quantity) * 60 * 1000) / DEMO_SPEED;
}

/* ---------- Orders ---------- */

export type OrderStage = 'received' | 'preparing' | 'ready';

export function getOrderStatus(order: Order, now: number) {
  const elapsed = now - order.placedAt;
  const remaining = Math.max(0, order.prepMs - elapsed);
  const progress = order.prepMs > 0 ? Math.min(1, Math.max(0, elapsed / order.prepMs)) : 1;
  const ready = elapsed >= order.prepMs;
  const stage: OrderStage = ready ? 'ready' : progress < 0.1 ? 'received' : 'preparing';
  return { remaining, progress, ready, stage };
}

export const readyAt = (order: Order) => order.placedAt + order.prepMs;
