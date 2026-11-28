import React, { memo, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '../theme';

type IconName = ComponentProps<typeof Feather>['name'];

export const SettingsGroup = memo(function SettingsGroup({ children }: { children: ReactNode }) {
  return <View style={styles.group}>{children}</View>;
});

interface RowProps {
  icon: IconName;
  label: string;
  caption?: string;
  value?: string;
  /** Leave out for a read-only row (no chevron, not pressable). */
  onPress?: () => void;
  last?: boolean;
}

export const SettingsRow = memo(function SettingsRow({
  icon,
  label,
  caption,
  value,
  onPress,
  last,
}: RowProps) {
  const body = (
    <>
      <View style={styles.iconWrap}>
        <Feather name={icon} size={16} color={colors.brandDark} />
      </View>
      <View style={styles.textCol}>
        <Text style={styles.label}>{label}</Text>
        {!!caption && <Text style={styles.caption}>{caption}</Text>}
      </View>
      {!!value && <Text style={styles.value}>{value}</Text>}
      {!!onPress && <Feather name="chevron-right" size={16} color={colors.mutedLight} />}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, !last && styles.divider]}>{body}</View>;
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
    >
      {body}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  group: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pressed: {
    opacity: 0.85,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  caption: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 17,
  },
  value: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.muted,
  },
});