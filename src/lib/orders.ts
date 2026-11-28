import { supabase } from './supabase';
import type { Json } from './database.types';
import type { CartItem, Order, OrderStatus, PaymentInput, PaymentMethod, PaymentStatus } from '../types';
import { pointsPerItem } from '../utils/shop';

const RECEIPT_BUCKET = 'payment-receipts';

const COLUMNS =
  'id, items, total, prep_ms, status, created_at, payment_method, payment_status, payment_ref_no, payment_proof_url, points_earned, discount_amount';

interface OrderRow {
  id: string;
  items: CartItem[];
  total: number | string;
  prep_ms: number;
  status: OrderStatus;
  created_at: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_ref_no: string | null;
  payment_proof_url: string | null;
  points_earned: number;
  discount_amount: number | string;
}

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    items: row.items,
    total: Number(row.total),
    placedAt: new Date(row.created_at).getTime(),
    prepMs: row.prep_ms,
    status: row.status,
    pickedUp: row.status === 'completed',
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paymentRefNo: row.payment_ref_no ?? undefined,
    paymentReceiptUrl: row.payment_proof_url ?? undefined,
    pointsEarned: row.points_earned,
    discountAmount: Number(row.discount_amount),
  };
}

async function uploadPaymentReceipt(
  localUri: string,
): Promise<{ publicUrl: string; filePath: string }> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id ?? 'anon';

  const extMatch = localUri.split('?')[0].match(/\.([a-zA-Z0-9]+)$/);
  const ext = (extMatch?.[1] ?? 'jpg').toLowerCase();
  const contentType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const res = await fetch(localUri);
  const arrayBuffer = await res.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from(RECEIPT_BUCKET)
    .upload(filePath, arrayBuffer, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(RECEIPT_BUCKET).getPublicUrl(filePath);
  return { publicUrl: data.publicUrl, filePath };
}

export async function fetchOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .schema('sweetbrew')
    .from('orders')
    .select(COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as OrderRow[]).map(toOrder);
}

export async function placeOrder(
  items: CartItem[],
  total: number,
  prepMs: number,
  payment: PaymentInput,
): Promise<Order> {
  let uploaded: { publicUrl: string; filePath: string } | null = null;
  if (payment.receiptUri) {
    uploaded = await uploadPaymentReceipt(payment.receiptUri);
  }

  const { data, error } = await supabase
    .schema('sweetbrew')
    .from('orders')
    .insert({
      items: items as unknown as Json,
      total,
      prep_ms: prepMs,
      status: 'pending',
      payment_method: payment.method,
      payment_ref_no: payment.refNo ?? null,
      payment_proof_url: uploaded?.publicUrl ?? null,
      points_earned: items.reduce((p, i) => p + i.quantity * pointsPerItem(i.drink.category), 0),
    })
    .select(COLUMNS)
    .single();

  if (error) {
    if (uploaded) {
      supabase.storage.from(RECEIPT_BUCKET).remove([uploaded.filePath]).catch(() => {});
    }
    throw error;
  }
  return toOrder(data as unknown as OrderRow);
}
export async function markPickedUp(id: string): Promise<void> {
  const { error } = await supabase
    .schema('sweetbrew')
    .rpc('complete_order', { p_order_id: id });
  if (error) throw error;
}

export async function reportArrival(orderId: string, distanceM: number, inside: boolean): Promise<void> {
  const { error } = await supabase
    .schema('sweetbrew')
    .rpc('report_arrival', {
      p_order_id: orderId,
      p_distance_m: Math.round(distanceM),
      p_inside: inside,
    });
  if (error) throw error;
}