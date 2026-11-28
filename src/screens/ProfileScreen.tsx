import React, { memo, useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { Feather } from '@expo/vector-icons';
import AppSettingsSheet from '../components/AppSettingsSheet';
import EditProfileSheet from '../components/EditProfileSheet';
import ConfirmDialog from '../components/ConfirmDialog';
import HelpCenterSheet from '../components/HelpCenterSheet';
import OrderCard from '../components/OrderCard';
import RewardsSheet from '../components/RewardsSheet';
import { SettingsGroup, SettingsRow } from '../components/SettingsRow';
import StoreSheet from '../components/StoreSheet';
import VipBadge from '../components/VipBadge';
import { STORE } from '../constants/config';
import { useAuth } from '../context/AuthContext';
import { NAV_CLEARANCE, colors, radius } from '../theme';
import type { Order } from '../types';

const PAST_PREVIEW = 3; // past orders shown before "View all"

type SheetKey = 'edit' | 'rewards' | 'app' | 'help' | 'map' | null;

const SectionLabel = memo(function SectionLabel({
  children,
  first,
}: {
  children: string;
  first?: boolean;
}) {
  return <Text style={[styles.sectionLabel, first && styles.sectionLabelFirst]}>{children}</Text>;
});

interface Props {
  activeOrders: Order[];
  pastOrders: Order[];
  onPickedUp: (id: string) => void;
  points: number | null;
  pointsLoading: boolean;
}

function ProfileScreenBase({
  activeOrders,
  pastOrders,
  onPickedUp,
  points,
  pointsLoading,
}: Props) {
  const { profile, signOut } = useAuth();

  // One state for every sheet so only one can be open at a time
  const [sheet, setSheet] = useState<SheetKey>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [showAllPast, setShowAllPast] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1200);
  }, []);

  const initials = (profile?.fullName ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const orderCount = activeOrders.length + pastOrders.length;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
        }
      >
        {/* Account */}
        <View style={styles.accountCard}>
          <Pressable
            style={({ pressed }) => [styles.accountTop, pressed && styles.pressed]}
            onPress={() => setSheet('edit')}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
          >
            <View style={styles.avatar}>
              {initials ? (
                <Text style={styles.avatarText}>{initials}</Text>
              ) : (
                <Feather name="user" size={20} color={colors.brandDark} />
              )}
            </View>
            <View style={styles.accountText}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, styles.nameShrink]} numberOfLines={1}>
                  {profile?.fullName || 'Sweet Brew Customer'}
                </Text>
                {profile?.isVip && <VipBadge />}
              </View>
              {!!profile?.email && (
                <Text style={styles.email} numberOfLines={1}>
                  {profile.email}
                </Text>
              )}
            </View>
            <Feather name="edit-2" size={18} color={colors.mutedLight} />
          </Pressable>

          <View style={styles.statsRow}>
            <Pressable
              style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
              onPress={() => setSheet('rewards')}
              accessibilityRole="button"
              accessibilityLabel="View E-Stamp rewards"
            >
              <View style={styles.statValueRow}>
                <Feather name="award" size={15} color={colors.brand} />
                <Text style={styles.statValue}>{pointsLoading ? '…' : points ?? 0}</Text>
              </View>
              <Text style={styles.statLabel}>Points</Text>
            </Pressable>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{orderCount}</Text>
              <Text style={styles.statLabel}>Orders</Text>
            </View>
          </View>
        </View>

        {/* Orders */}
        <SectionLabel>Active orders</SectionLabel>
        {activeOrders.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="coffee" size={32} color={colors.mutedLight} />
            <Text style={styles.emptyText}>No active orders. Treat yourself!</Text>
          </View>
        ) : (
          activeOrders.map((o) => <OrderCard key={o.id} order={o} onPickedUp={onPickedUp} />)
        )}

        {pastOrders.length > 0 && (
          <>
            <SectionLabel>Past orders</SectionLabel>
            {(showAllPast ? pastOrders : pastOrders.slice(0, PAST_PREVIEW)).map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
            {pastOrders.length > PAST_PREVIEW && (
              <SettingsGroup>
                <SettingsRow
                  icon={showAllPast ? 'chevron-up' : 'clock'}
                  label={showAllPast ? 'Show fewer' : `View all ${pastOrders.length} past orders`}
                  onPress={() => setShowAllPast((v) => !v)}
                  last
                />
              </SettingsGroup>
            )}
          </>
        )}

        {/* Settings */}
        <SectionLabel>Settings</SectionLabel>
        <SettingsGroup>
          <SettingsRow
            icon="award"
            label="E-Stamp rewards"
            caption="Check your stamp card and reward tiers"
            value={pointsLoading ? undefined : `${points ?? 0} pts`}
            onPress={() => setSheet('rewards')}
          />
          <SettingsRow icon="settings" label="App settings" onPress={() => setSheet('app')} />
          <SettingsRow
            icon="map"
            label="Store & pickup zone"
            onPress={() => setSheet('map')}
          />
          <SettingsRow
            icon="help-circle"
            label="Help center"
            onPress={() => setSheet('help')}
            last
          />
        </SettingsGroup>

        {/* About */}
        <SectionLabel>About</SectionLabel>
        <SettingsGroup>
          <SettingsRow icon="home" label={STORE.name} caption={STORE.address} />
          <SettingsRow icon="info" label="Version" value={version} last />
        </SettingsGroup>

        {/* Sign out */}
        <Pressable
          style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}
          onPress={() => setConfirmingSignOut(true)}
          accessibilityRole="button"
        >
          <Feather name="log-out" size={16} color={colors.danger} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </ScrollView>

      <EditProfileSheet visible={sheet === 'edit'} onClose={closeSheet} />
      <RewardsSheet
        visible={sheet === 'rewards'}
        points={points}
        pointsLoading={pointsLoading}
        isVip={!!profile?.isVip}
        onClose={closeSheet}
      />
      <AppSettingsSheet visible={sheet === 'app'} onClose={closeSheet} />
      <HelpCenterSheet visible={sheet === 'help'} onClose={closeSheet} />
      <StoreSheet visible={sheet === 'map'} onClose={closeSheet} />
      <ConfirmDialog
        visible={confirmingSignOut}
        title="Sign out?"
        
        message="You can sign back in any time."
        confirmLabel="Sign out"
        destructive
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
      />
    </>
  );
}

export default memo(ProfileScreenBase);

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    paddingHorizontal: 20,
  },
  content: {
    paddingTop: 16,
    paddingBottom: NAV_CLEARANCE,
  },
  pressed: {
    opacity: 0.85,
  },

  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 28,
    marginBottom: 12,
  },
  sectionLabelFirst: {
    marginTop: 0,
  },

  accountCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
  },
  accountTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.brandDark,
    letterSpacing: 0.5,
  },
  accountText: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nameShrink: {
    flexShrink: 1,
  },
  name: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.ink,
  },
  email: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingVertical: 12,
    marginTop: 16,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
  },

  empty: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingVertical: 28,
  },
  emptyText: {
    color: colors.muted,
    marginTop: 10,
    fontSize: 14,
  },

  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.closedBg,
    borderRadius: radius.md,
    paddingVertical: 14,
    marginTop: 28,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.danger,
  },
});