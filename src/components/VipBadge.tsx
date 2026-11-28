import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../theme';

interface Props {
  /** 'light' sits on white cards, 'dark' sits on the brown header */
  tone?: 'light' | 'dark';
}

function VipBadgeBase({ tone = 'light' }: Props) {
  const onHeader = tone === 'dark';
  const bg = onHeader ? colors.accent : colors.header;
  const fg = onHeader ? colors.header : colors.accent;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]} accessible accessibilityLabel="VIP member">
      <Feather name="star" size={10} color={fg} />
      <Text style={[styles.text, { color: fg }]}>VIP</Text>
    </View>
  );
}

export default memo(VipBadgeBase);

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
});