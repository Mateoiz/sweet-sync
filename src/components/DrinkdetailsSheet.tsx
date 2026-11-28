import React, { memo, useRef } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../theme';
import type { Drink } from '../types';
import { pointsPerItem } from '../utils/shop';
import type { Rect, ViewRef } from './FlytoCart';

interface Props {
  drink: Drink | null; // null = closed
  onClose: () => void;
  onAdd: (drink: Drink, from?: Rect) => void; // `from` = image rect, for the fly-to-cart animation
}

function DrinkDetailSheetBase({ drink, onClose, onAdd }: Props) {
  const insets = useSafeAreaInsets();

  // Keep the last drink around so the content doesn't blank out mid slide-down.
  const last = useRef<Drink | null>(null);
  if (drink) last.current = drink;
  const d = drink ?? last.current;

  const points = d ? pointsPerItem(d.category) : 0;

  const imageRef = useRef<ViewRef>(null);
  const handleAdd = () => {
    if (!d) return;
    const node = imageRef.current;
    if (!node) return onAdd(d);
    node.measureInWindow((x, y, width, height) =>
      onAdd(d, width > 0 ? { x, y, width, height } : undefined)
    );
  };

  return (
    <Modal
      visible={drink !== null}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Tap outside the sheet to dismiss */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close details"
        />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.grabber} />

          {d && (
            <>
              <Pressable
                style={styles.closeBtn}
                onPress={onClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Feather name="x" size={20} color={colors.muted} />
              </Pressable>

              <View style={styles.headerRow}>
                {!!d.image && (
                  <View ref={imageRef} collapsable={false}>
                    <Image source={{ uri: d.image }} style={styles.image} />
                  </View>
                )}
                <View style={styles.headerText}>
                  <Text style={styles.category} numberOfLines={1}>
                    {d.category}
                  </Text>
                  <Text style={styles.name}>{d.name}</Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.price}>₱ {d.basePrice.toFixed(2)}</Text>
                    <View style={styles.ptsBadge}>
                      <Text style={styles.ptsBadgeText}>+{points} pts</Text>
                    </View>
                  </View>
                </View>
              </View>

              <Text style={styles.description}>
                {d.description || 'No description yet.'}
              </Text>

              <Pressable
                style={({ pressed }) => [styles.addBtn, pressed && styles.addBtnPressed]}
                onPress={handleAdd}
                accessibilityRole="button"
                accessibilityLabel={`Add ${d.name} to bag, ${d.basePrice.toFixed(2)} pesos`}
              >
                <Text style={styles.addBtnText}>Add to bag • ₱ {d.basePrice.toFixed(2)}</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

export default memo(DrinkDetailSheetBase);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(43, 27, 18, 0.45)',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '80%',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: 16,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    zIndex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  // Source photos are only ~150px, so keep this small; a full-width hero would look blurry.
  image: {
    width: 88,
    height: 88,
    borderRadius: radius.md,
    backgroundColor: colors.border,
  },
  headerText: {
    flex: 1,
    paddingRight: 24, // clear of the close button
  },
  category: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.3,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.brand,
  },
  ptsBadge: {
    backgroundColor: colors.brandTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  ptsBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.brandDark,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.body,
    marginTop: 18,
  },
  addBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 22,
  },
  addBtnPressed: {
    opacity: 0.9,
  },
  addBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
});