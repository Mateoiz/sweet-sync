export type Tab = 'menu' | 'cart' | 'profile';
export type Category = string; // categories now come from the menu table
export type CategoryFilter = 'All' | Category;
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'rejected';
export type PaymentMethod = 'gcash' | 'bank' | 'counter'; // 'counter' is VIP only

export interface PaymentInput {
  method: PaymentMethod;
  receiptUri?: string;
}

export interface Drink {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  priceType?: 'Fixed' | 'Starting from';
  description: string;
  image: string;
  available?: boolean;
}

export interface CartItem {
  cartId: string;
  drink: Drink;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  items: CartItem[];
  total: number;
  placedAt: number;
  prepMs: number;
  pickedUp: boolean;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReceiptUrl?: string;
  pointsEarned: number;
  discountAmount: number;
}

export interface PaymentInput {
  method: PaymentMethod;
  refNo?: string;
  receiptUri?: string;
}

export interface Order {
  id: string;
  items: CartItem[];
  total: number;
  placedAt: number;
  prepMs: number;
  pickedUp: boolean;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRefNo?: string;
  paymentReceiptUrl?: string;
  pointsEarned: number;
  discountAmount: number;
}
