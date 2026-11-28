import { supabase } from './supabase';
import type { CartItem, OrderStatus, PaymentMethod, PaymentStatus } from '../types';

export interface StaffOrder {
  id: string;
  customerName: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReceiptUrl?: string | null;
  createdAt: number;
  distanceM: number | null;
  insideZone: boolean;
}

interface Row {
  id: string;
  customer_id: string | null;
  items: CartItem[];
  total: number | string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_proof_url: string | null;
  created_at: string;
  customer_distance_m: number | null;
  inside_arrival_zone: boolean | null;
}

const COLUMNS =
  'id, customer_id, items, total, status, payment_method, payment_status, payment_proof_url, created_at, customer_distance_m, inside_arrival_zone';

export const HISTORY_PAGE = 40;

/** Adds customer names and converts rows into StaffOrder objects. */
async function toStaffOrders(rows: Row[]): Promise<StaffOrder[]> {
  const ids = Array.from(new Set(rows.map((r) => r.customer_id).filter((x): x is string => !!x)));

  // Names come from a narrow function so staff never read other profile fields (phone, PWD ID...)
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data: people, error: nameErr } = await supabase
      .schema('sweetbrew')
      .rpc('staff_customer_names', { p_ids: ids });
    if (nameErr) throw nameErr;
    for (const p of (people ?? []) as { id: string; full_name: string }[]) {
      names.set(p.id, p.full_name);
    }
  }

  return rows.map((r) => ({
    id: r.id,
    customerName: (r.customer_id && names.get(r.customer_id)) || 'Customer',
    items: r.items,
    total: Number(r.total),
    status: r.status,
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status,
    paymentReceiptUrl: r.payment_proof_url ?? null,
    createdAt: new Date(r.created_at).getTime(),
    distanceM: r.customer_distance_m,
    insideZone: !!r.inside_arrival_zone,
  }));
}

/** Everything still in progress, plus everything placed today. */
export async function fetchStaffOrders(): Promise<StaffOrder[]> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .schema('sweetbrew')
    .from('orders')
    .select(COLUMNS)
    .or(`status.in.(pending,preparing,ready),created_at.gte.${startOfDay.toISOString()}`)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw error;

  return toStaffOrders((data ?? []) as Row[]);
}

/**
 * Finished orders (completed or cancelled), newest first, one page at a time.
 * Pass the createdAt of the oldest order you already have to get the next page.
 */
export async function fetchStaffHistory(before?: number): Promise<StaffOrder[]> {
  let query = supabase
    .schema('sweetbrew')
    .from('orders')
    .select(COLUMNS)
    .in('status', ['completed', 'cancelled'])
    .order('created_at', { ascending: false })
    .limit(HISTORY_PAGE);

  if (before !== undefined) query = query.lt('created_at', new Date(before).toISOString());

  const { data, error } = await query;
  if (error) throw error;

  return toStaffOrders((data ?? []) as Row[]);
}

async function call(fn: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.schema('sweetbrew').rpc(fn, args);
  if (error) throw error;
}

export const reviewPayment = (orderId: string, approve: boolean) =>
  call('staff_review_payment', { p_order_id: orderId, p_approve: approve });

export const startCounterOrder = (orderId: string) =>
  call('staff_start_counter_order', { p_order_id: orderId });

export const markReady = (orderId: string) => call('staff_mark_ready', { p_order_id: orderId });

export const confirmPickup = (orderId: string) =>
  call('staff_confirm_pickup', { p_order_id: orderId });

export async function deleteReceipt(receiptUrl?: string | null): Promise<void> {
  if (!receiptUrl) return;
  const marker = '/payment-receipts/';
  const idx = receiptUrl.indexOf(marker);
  if (idx === -1) return;

  const cleanPath = receiptUrl.slice(idx + marker.length).split('?')[0];
  const path = decodeURIComponent(cleanPath);
  const { error } = await supabase.storage.from('payment-receipts').remove([path]);
  if (error) console.warn('[deleteReceipt] failed:', error.message);
}