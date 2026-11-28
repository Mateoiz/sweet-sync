import React, { memo, useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../theme';
import type { Drink } from '../types';
import { pointsPerItem } from '../utils/shop';
import DrinkImage from './DrinkImage';
import type { Rect, ViewRef } from './FlytoCart';
interface Props {
  drink: Drink;
  suggested: boolean;
  onPress: (drink: Drink) => void; // opens the detail sheet
  onAdd: (drink: Drink, from?: Rect) => void; // 1-tap add to bag; `from` drives the fly animation
}


function MenuCardBase({ drink, suggested, onPress, onAdd }: Props) {
  const handlePress = useCallback(() => onPress(drink), [onPress, drink]);
  const addRef = useRef<ViewRef>(null);
  const handleAdd = useCallback(() => {
    const node = addRef.current;
    if (!node) return onAdd(drink);
    node.measureInWindow((x, y, width, height) =>
      onAdd(drink, width > 0 ? { x, y, width, height } : undefined)
    );
  }, [onAdd, drink]);
  const pointsText = `+${pointsPerItem(drink.category)} pts`;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${drink.name}, ₱${drink.basePrice.toFixed(2)}. View details`}
    >
      <DrinkImage uri={drink.image} />
      <View style={styles.info}>
        <View style={styles.tagRow}>
          {suggested && (
            <View style={styles.tag}>
              <Text style={styles.tagText}>Perfect for now</Text>
            </View>
          )}
          <View style={styles.ptsBadge}>
            <Text style={styles.ptsText}>{pointsText}</Text>
          </View>
        </View>
        <Text style={styles.name}>{drink.name}</Text>
        <Text style={styles.desc} numberOfLines={2}>
          {drink.description}
        </Text>
        <Text style={styles.price}>₱ {drink.basePrice.toFixed(2)}</Text>
      </View>
      <Pressable
        ref={addRef}
        collapsable={false}
        style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        onPress={handleAdd}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Add ${drink.name} to bag`}
      >
        <Feather name="plus" size={18} color={colors.white} />
      </Pressable>
    </Pressable>
  );
}

export default memo(MenuCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 20,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  info: {
    flex: 1,
    marginHorizontal: 14,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  tag: {
    backgroundColor: colors.brandTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tagText: {
    color: colors.brandDark,
    fontSize: 10,
    fontWeight: '800',
  },
  ptsBadge: {
    backgroundColor: colors.bg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ptsText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.muted,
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
  addButton: {
    backgroundColor: colors.ink,
    padding: 10,
    borderRadius: 12,
  },
});
