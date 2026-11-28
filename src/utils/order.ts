import type { PaymentMethod } from '../types';

/** Short, readable order code (e.g. "#A3F9") instead of the full UUID. */
export const orderCode = (id: string): string => `#${id.replace(/-/g, '').slice(0, 4).toUpperCase()}`;

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  gcash: 'GCash',
  bank: 'Bank transfer',
  counter: 'Pay at counter',
};
