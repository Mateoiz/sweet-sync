import React, { memo, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, NAV_HEIGHT, NAV_GAP, CART_BAR_HEIGHT, navBottom } from '../theme';
import { FLY_MS } from './FlytoCart';

interface Props {
  count: number;
  total: number;
  hidden?: boolean; // e.g. when already on the cart tab
  onPress: () => void;
}

function FloatingCartBarBase({ count, total, hidden, onPress }: Props) {
  const insets = useSafeAreaInsets();

  // Bump the badge when a flying thumbnail lands (hooks must stay above the early return)
  const bump = useRef(new Animated.Value(1)).current;
  const prevCount = useRef(count);
  useEffect(() => {
    if (count > prevCount.current && !hidden) {
      Animated.sequence([
        Animated.delay(FLY_MS - 60),
        Animated.timing(bump, { toValue: 1.35, duration: 90, useNativeDriver: true }),
        Animated.spring(bump, {
          toValue: 1,
          stiffness: 300,
          damping: 12,
          mass: 0.8,
          useNativeDriver: true,
        }),
      ]).start();
    }
    prevCount.current = count;
  }, [count, hidden, bump]);

  if (count === 0 || hidden) return null;

  return (
    <View
      style={[styles.container, { bottom: navBottom(insets.bottom) + NAV_HEIGHT + NAV_GAP }]}
      pointerEvents="box-none"
    >
      <Pressable
        style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
accessibilityLabel={`View cart, ${count} ${count === 1 ? 'item' : 'items'}, total ${total.toFixed(2)} pesos`}
      >
        <View style={styles.left}>
          <Animated.View style={[styles.badge, { transform: [{ scale: bump }] }]}>
            <Text style={styles.badgeText}>{count}</Text>
          </Animated.View>
          <Text style={styles.title}>View your bag</Text>
        </View>
        <View style={styles.right}>
          <Text style={styles.total}>₱ {total.toFixed(2)}</Text>
          <Feather name="chevron-right" size={16} color={colors.white} />
        </View>
      </Pressable>
    </View>
  );
}

export default memo(FloatingCartBarBase);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 100,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.brandDark,
    height: CART_BAR_HEIGHT,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  pressed: {
    opacity: 0.92,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badge: {
    backgroundColor: colors.accent,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800',
  },
  title: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  total: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
});