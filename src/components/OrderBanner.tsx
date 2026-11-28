import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../theme';
import type { Order } from '../types';
import { orderCode } from '../utils/order';

interface Props {
  order: Order;
  onPress: () => void;
}

function copyFor(order: Order): { icon: 'clock' | 'coffee' | 'check-circle'; title: string; sub: string } {
  switch (order.status) {
    case 'ready':
      return {
        icon: 'check-circle',
        title: 'Your order is ready!',
        sub:
          order.paymentMethod === 'counter'
            ? 'Head to the counter, pay and pick it up'
            : 'Head to the counter to pick it up',
      };
    case 'preparing':
      return { icon: 'coffee', title: 'Preparing your order', sub: 'Your drinks are being made' };
    default:
      return {
        icon: 'clock',
        title:
          order.paymentMethod === 'counter'
            ? 'Waiting for the barista'
            : 'Checking your payment',
        sub:
          order.paymentMethod === 'counter'
            ? 'We will start as soon as the barista accepts'
            : 'We are verifying your payment reference',
      };
  }
}

// Driven by the order's real status (set by the barista), not a timer.
function OrderBannerBase({ order, onPress }: Props) {
  const c = copyFor(order);
  const isReady = order.status === 'ready';

  return (
    <Pressable
      style={({ pressed }) => [styles.banner, isReady && styles.ready, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Feather name={c.icon} size={20} color={colors.white} />
      <View style={styles.body}>
        <Text style={styles.title}>{c.title}</Text>
        <Text style={styles.sub}>
          {orderCode(order.id)} • {c.sub}
        </Text>
      </View>
      <Feather name="chevron-right" size={18} color={colors.white} />
    </Pressable>
  );
}

export default memo(OrderBannerBase);

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.ink,
    padding: 16,
    borderRadius: 18,
    marginBottom: 16,
  },
  ready: {
    backgroundColor: colors.brand,
  },
  pressed: {
    opacity: 0.85,
  },
  body: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  sub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    marginTop: 2,
  },
});
