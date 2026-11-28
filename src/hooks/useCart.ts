import { useCallback, useMemo, useState } from 'react';
import type { CartItem, Drink } from '../types';
import { pointsPerItem } from '../utils/shop';

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  const add = useCallback((drink: Drink) => {
    const cartId = drink.id; // 1 item variant per drink since there are no size/sugar options
    setItems((prev) => {
      if (prev.some((i) => i.cartId === cartId)) {
        return prev.map((i) => (i.cartId === cartId ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { cartId, drink, quantity: 1, unitPrice: drink.basePrice }];
    });
  }, []);

  const changeQty = useCallback((cartId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.cartId === cartId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const { count, total, pointsEarned } = useMemo(() => {
    const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const totalPrice = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

    // E-Stamp points: 5 per drink, 10 per food/pastry (see pointsPerItem)
    const earned = items.reduce((pts, i) => pts + i.quantity * pointsPerItem(i.drink.category), 0);

    return { count: totalCount, total: totalPrice, pointsEarned: earned };
  }, [items]);

  return { items, count, total, pointsEarned, add, changeQty, clear };
}
