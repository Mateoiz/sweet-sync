import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
} from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { CATEGORIES } from '../constants/config';
import { MENU_ITEMS } from '../data/menu';
import { colors, radius } from '../theme';
import type { CategoryFilter } from '../types';

type IconName = ComponentProps<typeof Feather>['name'];

// Content-aware icon mapping per category
const CATEGORY_ICONS: Partial<Record<CategoryFilter, IconName>> = {
  All: 'grid',
  'Bottled Beverages': 'package',
  'Espresso Based Drinks (Iced)': 'zap',
  'Espresso Based Drinks (Hot)': 'coffee',
  'Milk Based Drinks (Iced)': 'droplet',
  'Lemonade Series': 'sun',
  'Toast and Treasures': 'shopping-bag',
};

// Shorter text for the pills; the full name is still used for accessibility
const SHORT_LABELS: Partial<Record<CategoryFilter, string>> = {
  'Bottled Beverages': 'Bottled',
  'Espresso Based Drinks (Iced)': 'Iced Espresso',
  'Espresso Based Drinks (Hot)': 'Hot Espresso',
  'Milk Based Drinks (Iced)': 'Iced Milk',
  'Lemonade Series': 'Lemonade',
  'Toast and Treasures': 'Toast & Treasures',
};
// Pre-compute static item counts from MENU_ITEMS so pills are content-aware by default
const DEFAULT_COUNTS: Partial<Record<CategoryFilter, number>> = MENU_ITEMS.reduce(
  (acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    acc.All = (acc.All ?? 0) + 1;
    return acc;
  },
  {} as Partial<Record<CategoryFilter, number>>
);

/* ---------- One pill ---------- */

interface PillProps {
  label: CategoryFilter;
  count?: number;
  active: boolean;
  onPress: (category: CategoryFilter) => void;
  onLayout: (category: CategoryFilter, e: LayoutChangeEvent) => void;
}

const Pill = memo(function Pill({ label, count, active, onPress, onLayout }: PillProps) {
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: active ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // color/border interpolation
    }).start();
  }, [active, progress]);

  const handlePressIn = useCallback(() => {
    Animated.spring(pressScale, {
      toValue: 0.95,
      stiffness: 400,
      damping: 22,
      useNativeDriver: false,
    }).start();
  }, [pressScale]);

  const handlePressOut = useCallback(() => {
    Animated.spring(pressScale, {
      toValue: 1,
      stiffness: 400,
      damping: 20,
      useNativeDriver: false,
    }).start();
  }, [pressScale]);

  const animated = useMemo(
    () => ({
      pill: {
        backgroundColor: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [colors.card, colors.brand],
        }),
        borderColor: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [colors.border, colors.brand],
        }),
        transform: [{ scale: pressScale }],
      },
      text: {
        color: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [colors.ink, colors.white],
        }),
      },
      badge: {
        backgroundColor: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [colors.bg, 'rgba(255, 255, 255, 0.22)'],
        }),
      },
      badgeText: {
        color: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [colors.muted, colors.white],
        }),
      },
    }),
    [progress, pressScale]
  );

  const iconName = CATEGORY_ICONS[label] ?? 'tag';

  return (
    <Pressable
      onPress={() => onPress(label)}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onLayout={(e) => onLayout(label, e)}
      hitSlop={4}
      accessibilityRole="tab"
      accessibilityLabel={count !== undefined ? `${label}, ${count} items` : label}
      accessibilityState={{ selected: active }}
    >
      <Animated.View style={[styles.pill, animated.pill]}>
        <Feather
          name={iconName}
          size={13}
          color={active ? colors.white : colors.brandDark}
        />
        <Animated.Text style={[styles.text, active && styles.textActive, animated.text]}>
          {SHORT_LABELS[label] ?? label}
        </Animated.Text>
        {count !== undefined && count > 0 && (
          <Animated.View style={[styles.badge, animated.badge]}>
            <Animated.Text style={[styles.badgeText, animated.badgeText]}>
              {count}
            </Animated.Text>
          </Animated.View>
        )}
      </Animated.View>
    </Pressable>
  );
});

/* ---------- The row ---------- */

interface Props {
  selected: CategoryFilter;
  onSelect: (category: CategoryFilter) => void;
  categories?: readonly CategoryFilter[];
  counts?: Partial<Record<CategoryFilter, number>>;
}

type ScrollViewHandle = ComponentRef<typeof ScrollView>;

function CategoryPillsBase({
  selected,
  onSelect,
  categories = CATEGORIES,
  counts = DEFAULT_COUNTS,
}: Props) {
  const scrollRef = useRef<ScrollViewHandle>(null);
  const layouts = useRef<Partial<Record<CategoryFilter, { x: number; width: number }>>>({});
  const [containerWidth, setContainerWidth] = useState(0);

  const centerPill = useCallback(
    (cat: CategoryFilter, cWidth: number) => {
      const l = layouts.current[cat];
      if (!l || cWidth === 0) return;
      scrollRef.current?.scrollTo({
        x: Math.max(0, l.x - (cWidth - l.width) / 2),
        animated: true,
      });
    },
    []
  );

  const handlePillLayout = useCallback(
    (cat: CategoryFilter, e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      layouts.current[cat] = { x, width };
      if (cat === selected && containerWidth > 0) {
        centerPill(cat, containerWidth);
      }
    },
    [selected, containerWidth, centerPill]
  );

  // Keep the active pill centered as the menu scrolls underneath
  useEffect(() => {
    centerPill(selected, containerWidth);
  }, [selected, containerWidth, centerPill]);

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
        contentContainerStyle={styles.content}
      >
        {categories.map((cat) => (
          <Pill
            key={cat}
            label={cat}
            count={counts[cat]}
            active={selected === cat}
            onPress={onSelect}
            onLayout={handlePillLayout}
          />
        ))}
      </ScrollView>
    </View>
  );
}

export default memo(CategoryPillsBase);

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  content: {
    gap: 8,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  textActive: {
    fontWeight: '800',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radius.sm,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});