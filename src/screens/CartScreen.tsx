import React, { memo, useCallback, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DrinkImage from '../components/DrinkImage';
import { useStoreStatus } from '../hooks/useNow';
import { NAV_CLEARANCE, NAV_GAP, NAV_HEIGHT, colors, navBottom, radius } from '../theme';
import type { CartItem } from '../types';
import { OPENS_AT_LABEL } from '../utils/shop';

type IconName = ComponentProps<typeof Feather>['name'];

const BAR_HEIGHT = 64;

/* ---------- Cart row ---------- */

interface RowProps {
  item: CartItem;
  onChangeQty: (cartId: string, delta: number) => void;
}

const CartRow = memo(function CartRow({ item, onChangeQty }: RowProps) {
  const dec = useCallback(() => onChangeQty(item.cartId, -1), [onChangeQty, item.cartId]);
  const inc = useCallback(() => onChangeQty(item.cartId, 1), [onChangeQty, item.cartId]);

  return (
    <View style={styles.row}>
      <DrinkImage uri={item.drink.image} />
      <View style={styles.rowInfo}>
        <Text style={styles.name} numberOfLines={2}>
          {item.drink.name}
        </Text>
        <Text style={styles.desc} numberOfLines={1}>
          {item.drink.category}
        </Text>
        <Text style={styles.price}>₱ {(item.unitPrice * item.quantity).toFixed(2)}</Text>
      </View>
      <View style={styles.qtyRow}>
        <Pressable
          style={styles.qtyBtn}
          onPress={dec}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Remove one ${item.drink.name}`}
        >
          <Feather name={item.quantity === 1 ? 'trash-2' : 'minus'} size={14} color={colors.ink} />
        </Pressable>
        <Text style={styles.qtyNum}>{item.quantity}</Text>
        <Pressable
          style={styles.qtyBtn}
          onPress={inc}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Add one ${item.drink.name}`}
        >
          <Feather name="plus" size={14} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
});

/* ---------- Screen ---------- */

interface Props {
  items: CartItem[];
  count: number;
  total: number;
  pointsEarned: number;
  /** true = inside pickup area, false = outside, null/undefined = still locating */
  pickupAllowed: boolean | null | undefined;
  onChangeQty: (cartId: string, delta: number) => void;
  onCheckout: () => void;
}

function CartScreenBase({
  items,
  count,
  total,
  pointsEarned,
  pickupAllowed,
  onChangeQty,
  onCheckout,
}: Props) {
  const insets = useSafeAreaInsets();
  const { status } = useStoreStatus();

  const hasItems = items.length > 0;

  // Heads-up only. You can still open checkout, which blocks the order with the exact reason.
  let notice: { icon: IconName; text: string } | null = null;
  if (!status.open) {
    notice = {
      icon: 'moon',
      text: `We're closed right now. You can build your bag, but checkout opens at ${OPENS_AT_LABEL}.`,
    };
  } else if (pickupAllowed === false) {
    notice = {
      icon: 'map-pin',
      text: "You're outside our pickup area. Move closer to place an order.",
    };
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: NAV_CLEARANCE + (hasItems ? BAR_HEIGHT + NAV_GAP : 0) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {!hasItems ? (
          <View style={styles.empty}>
            <Feather name="shopping-bag" size={44} color={colors.mutedLight} />
            <Text style={styles.emptyTitle}>Your bag is empty</Text>
            <Text style={styles.emptyText}>Add something from the menu and it will show up here.</Text>
          </View>
        ) : (
          <>
            <View style={styles.titleRow}>
              <Text style={styles.title}>Your bag</Text>
              <Text style={styles.titleCount}>
                {count} {count === 1 ? 'item' : 'items'}
              </Text>
            </View>

            {notice && (
              <View style={styles.notice}>
                <Feather name={notice.icon} size={16} color={colors.closedIcon} />
                <Text style={styles.noticeText}>{notice.text}</Text>
              </View>
            )}

            {items.map((item) => (
              <CartRow key={item.cartId} item={item} onChangeQty={onChangeQty} />
            ))}

            <View style={styles.summary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Subtotal ({count} {count === 1 ? 'item' : 'items'})
                </Text>
                <Text style={styles.summaryValue}>₱ {total.toFixed(2)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <View style={styles.pointsLabel}>
                  <Feather name="award" size={14} color={colors.brandDark} />
                  <Text style={styles.summaryLabel}>E-Stamp Points</Text>
                </View>
                <Text style={styles.pointsValue}>+{pointsEarned} pts</Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {hasItems && (
        <View
          style={[styles.bar, { bottom: navBottom(insets.bottom) + NAV_HEIGHT + NAV_GAP }]}
          pointerEvents="box-none"
        >
          <View>
            <Text style={styles.barLabel}>Total</Text>
            <Text style={styles.barTotal}>₱ {total.toFixed(2)}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.barBtn, pressed && styles.pressed]}
            onPress={onCheckout}
            accessibilityRole="button"
            accessibilityLabel={`Checkout, ${count} ${count === 1 ? 'item' : 'items'}, total ${total.toFixed(2)} pesos`}
          >
            <Text style={styles.barBtnText}>Checkout ({count})</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default memo(CartScreenBase);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    paddingHorizontal: 20,
  },
  content: {
    paddingTop: 16,
  },
  pressed: {
    opacity: 0.9,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.4,
  },
  titleCount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
  },

  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.closedBg,
    padding: 12,
    borderRadius: radius.md,
    marginBottom: 14,
  },
  noticeText: {
    flex: 1,
    color: colors.closedText,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },

  row: {
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 20,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowInfo: {
    flex: 1,
    marginHorizontal: 14,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 3,
  },
  desc: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 6,
  },
  price: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.brand,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyBtn: {
    backgroundColor: colors.bg,
    padding: 6,
    borderRadius: 8,
  },
  qtyNum: {
    minWidth: 14,
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 14,
    color: colors.ink,
  },

  summary: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.body,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.ink,
  },
  pointsLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pointsValue: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.brandDark,
  },

  bar: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 100,
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: 18,
    paddingRight: 9,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  barTotal: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 1,
  },
  barBtn: {
    height: 46,
    paddingHorizontal: 22,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },

  empty: {
    alignItems: 'center',
    paddingVertical: 56,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: '800',
    color: colors.ink,
  },
  emptyText: {
    color: colors.muted,
    marginTop: 6,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
