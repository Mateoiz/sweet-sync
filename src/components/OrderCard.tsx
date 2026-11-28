import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMinute } from '../hooks/useNow';
import { colors } from '../theme';
import type { Order, OrderStatus } from '../types';
import { PAYMENT_LABEL, orderCode } from '../utils/order';
import { timeAgo } from '../utils/time';

interface Props {
  order: Order;
  onPickedUp?: (id: string) => void;
}

const CHIP_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Done',
  cancelled: 'Cancelled',
};

// 0 = nothing yet, 1 = payment check, 2 = preparing, 3 = ready
const STEP: Record<OrderStatus, number> = {
  pending: 1,
  preparing: 2,
  ready: 3,
  completed: 3,
  cancelled: 0,
};

function statusLine(order: Order): string {
  switch (order.status) {
    case 'pending':
      return order.paymentMethod === 'counter'
        ? 'Waiting for the barista to accept'
        : 'Waiting for payment check';
    case 'preparing':
      return 'Preparing your order';
    case 'ready':
      return order.paymentMethod === 'counter' && order.paymentStatus !== 'paid'
        ? 'Ready. Pay at the counter to collect'
        : 'Ready for pickup';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return "Payment couldn't be verified";
  }
}

// Driven by the order's real status (set by the barista), not a timer.
function OrderCardBase({ order, onPickedUp }: Props) {
  const now = useMinute(); // only for the "x min ago" text
  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const step = STEP[order.status];
  const done = order.status === 'completed' || order.status === 'ready';
  const cancelled = order.status === 'cancelled';
  const canSelfComplete =
    !!onPickedUp && order.status === 'ready' && order.paymentStatus === 'paid';

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.topText}>
          <Text style={styles.id}>{orderCode(order.id)}</Text>
          <Text style={styles.meta}>
            {itemCount} {itemCount === 1 ? 'item' : 'items'} • ₱ {order.total.toFixed(2)} •{' '}
            {timeAgo(order.placedAt, now)}
          </Text>
        </View>
        <View style={[styles.chip, done && styles.chipDone, cancelled && styles.chipCancelled]}>
          <Text style={[styles.chipText, done && styles.chipTextDone, cancelled && styles.chipTextCancelled]}>
            {CHIP_LABEL[order.status]}
          </Text>
        </View>
      </View>

      {!cancelled && order.status !== 'completed' && (
        <View style={styles.steps}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={[styles.step, step >= n && styles.stepOn]} />
          ))}
        </View>
      )}
      <Text style={[styles.status, cancelled && styles.statusCancelled]}>{statusLine(order)}</Text>

      <Text style={styles.items} numberOfLines={2}>
        {order.items.map((i) => `${i.quantity}× ${i.drink.name}`).join(', ')}
      </Text>

      <Text style={styles.payment}>
        {PAYMENT_LABEL[order.paymentMethod]} • {order.paymentStatus === 'paid' ? 'Paid' : cancelled ? 'Not paid' : 'Awaiting payment'}
      </Text>

      {order.status === 'completed' && order.pointsEarned > 0 && (
        <View style={styles.rewardRow}>
          <Text style={styles.rewardText}>+{order.pointsEarned} E-Stamp Points earned</Text>
        </View>
      )}
      {!cancelled && order.status !== 'completed' && order.pointsEarned > 0 && (
        <View style={styles.rewardRow}>
          <Text style={styles.rewardText}>Earn +{order.pointsEarned} points at pickup</Text>
        </View>
      )}

      {cancelled && (
        <Text style={styles.cancelNote}>
          We couldn't match your payment reference. Please place a new order with the correct one.
        </Text>
      )}

      {canSelfComplete && (
        <Pressable
          style={styles.pickup}
          onPress={() => onPickedUp?.(order.id)}
          accessibilityRole="button"
        >
          <Text style={styles.pickupText}>I picked it up</Text>
        </Pressable>
      )}
    </View>
  );
}

export default memo(OrderCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 20,
    marginBottom: 14,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topText: {
    flex: 1,
    paddingRight: 10,
  },
  id: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
  },
  meta: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  chip: {
    backgroundColor: colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  chipDone: {
    backgroundColor: colors.brandTint,
  },
  chipCancelled: {
    backgroundColor: colors.closedBg,
  },
  chipText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  chipTextDone: {
    color: colors.brandDark,
  },
  chipTextCancelled: {
    color: colors.closedText,
  },
  steps: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 14,
  },
  step: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  stepOn: {
    backgroundColor: colors.brand,
  },
  status: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSoft,
    marginTop: 8,
  },
  statusCancelled: {
    color: colors.closedText,
  },
  items: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 8,
  },
  payment: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.mutedLight,
    marginTop: 6,
  },
  rewardRow: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.brandTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  rewardText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brandDark,
  },
  cancelNote: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.closedText,
    marginTop: 8,
  },
  pickup: {
    backgroundColor: colors.brand,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  pickupText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 14,
  },
});
