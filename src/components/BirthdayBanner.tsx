import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { colors, radius } from '../theme';
import { isBirthdayToday } from '../utils/birthday';

function BirthdayBannerBase() {
  const { profile } = useAuth();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || !isBirthdayToday(profile?.birthMonth ?? null, profile?.birthDay ?? null)) {
    return null;
  }

  const firstName = profile?.fullName?.split(' ')[0] ?? '';

  return (
    <View style={styles.card}>
      <View style={styles.iconWrap}>
        <Feather name="gift" size={20} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>Happy birthday{firstName ? `, ${firstName}` : ''}!</Text>
        <Text style={styles.sub}>
          Something sweet is on us today. Show this to the barista when you pick up.
        </Text>
      </View>
      <Pressable
        onPress={() => setDismissed(true)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Dismiss birthday message"
      >
        <Feather name="x" size={18} color={colors.header} />
      </Pressable>
    </View>
  );
}

export default memo(BirthdayBannerBase);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    padding: 14,
    marginTop: 16,
    marginBottom: 4,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.header,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.header,
  },
  sub: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.header,
    marginTop: 2,
    lineHeight: 17,
  },
});