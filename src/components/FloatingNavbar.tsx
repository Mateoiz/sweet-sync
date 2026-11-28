import React, { memo, useEffect, useMemo, useRef, type ComponentProps } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, NAV_HEIGHT, navBottom } from '../theme';
import type { Tab } from '../types';

type IconName = ComponentProps<typeof Feather>['name'];
type Anim = Animated.AnimatedInterpolation<number>;

interface LabelAnim {
  maxWidth: Anim;
  opacity: Anim;
  marginLeft: Anim;
}

const TABS: readonly { key: Tab; icon: IconName; label: string }[] = [
  { key: 'menu', icon: 'home', label: 'Menu' },
  { key: 'cart', icon: 'shopping-bag', label: 'Cart' },
  { key: 'profile', icon: 'user', label: 'Profile' },
];

const LABEL_MAX_WIDTH = 64;

/* ---------- One tab ---------- */

interface ItemProps {
  tab: Tab;
  icon: IconName;
  label: string;
  active: boolean;
  badge?: number;
  dot?: boolean;
  labelAnim: LabelAnim;
  onPress: (tab: Tab) => void;
}

const NavItem = memo(function NavItem({
  tab,
  icon,
  label,
  active,
  badge,
  dot,
  labelAnim,
  onPress,
}: ItemProps) {
  const color = active ? colors.brand : colors.body;

  return (
    <Pressable
      style={styles.item}
      onPress={() => onPress(tab)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
    >
      <View>
        <Feather name={icon} size={22} color={color} />
        {!!badge && badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        )}
        {dot && <View style={styles.readyDot} />}
      </View>
      <Animated.View style={[styles.labelWrap, labelAnim]}>
        <Text numberOfLines={1} style={[styles.label, { color }]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

/* ---------- The pill ---------- */

interface Props {
  active: Tab;
  collapsed: boolean;
  cartCount: number;
  hasReadyOrder: boolean;
  onChange: (tab: Tab) => void;
}

function FloatingNavbarBase({ active, collapsed, cartCount, hasReadyOrder, onChange }: Props) {
  const insets = useSafeAreaInsets();

  // 0 = labels shown, 1 = icons only. Runs once per collapse/expand (~240ms)
  // instead of on every scroll frame like the old scroll-linked version.
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: collapsed ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // width/padding are layout props
    }).start();
  }, [collapsed, progress]);

  const labelAnim = useMemo<LabelAnim>(
    () => ({
      maxWidth: progress.interpolate({ inputRange: [0, 1], outputRange: [LABEL_MAX_WIDTH, 0] }),
      opacity: progress.interpolate({
        inputRange: [0, 0.6],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
      marginLeft: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }),
    }),
    [progress]
  );

  const paddingHorizontal = useMemo(
    () => progress.interpolate({ inputRange: [0, 1], outputRange: [22, 14] }),
    [progress]
  );

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { bottom: navBottom(insets.bottom) }]}
    >
      <Animated.View style={[styles.pill, { paddingHorizontal }]}>

        {TABS.map((t) => (
          <NavItem
            key={t.key}
            tab={t.key}
            icon={t.icon}
            label={t.label}
            active={active === t.key}
            badge={t.key === 'cart' ? cartCount : undefined}
            dot={t.key === 'profile' ? hasReadyOrder : undefined}
            labelAnim={labelAnim}
            onPress={onChange}
          />
        ))}
      </Animated.View>
    </View>
  );
}

export default memo(FloatingNavbarBase);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: NAV_HEIGHT,
    borderRadius: radius.lg,
    gap: 12,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  labelWrap: {
    overflow: 'hidden',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -6,
    backgroundColor: colors.danger,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
  readyDot: {
    position: 'absolute',
    top: -2,
    right: -3,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
      borderColor: colors.card,
  },
});
