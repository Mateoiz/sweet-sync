import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { STORE } from '../constants/config';
import { useGeofenceContext } from '../context/GeofenceContext';
import { useStoreStatus } from '../hooks/useNow';
import { useAuth } from '../context/AuthContext';
import { colors, radius } from '../theme';
import { GREETINGS, getDaypart, type StoreTone } from '../utils/shop';
import { formatDistance } from '../utils/geo';
import RewardsSheet from './RewardsSheet';
import StoreSheet from './StoreSheet';
import VipBadge from './VipBadge';

interface Props {
  hasReadyOrder: boolean;
  onBellPress: () => void;
  collapsed: boolean;
  points: number | null;
  pointsLoading: boolean;
  visible?: boolean;
}

const TONE_DOT: Record<StoreTone, string> = {
  open: colors.brand,
  soon: colors.warn,
  closed: colors.danger,
};

function HeaderBase({
  hasReadyOrder,
  onBellPress,
  collapsed,
  points,
  pointsLoading,
  visible = true,
}: Props) {
  const { profile } = useAuth();
  const firstName = profile?.fullName?.split(' ')[0] ?? 'Guest';

  const [mapOpen, setMapOpen] = useState(false);
  const [rewardsOpen, setRewardsOpen] = useState(false);

  // 1. Scroll fold animation (0 = expanded, 1 = folded)
  const progress = useRef(new Animated.Value(collapsed ? 1 : 0)).current;
  const [cardHeight, setCardHeight] = useState<number | null>(null);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: collapsed ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [collapsed, progress]);

  const foldStyle = useMemo(
    () => ({
      height:
        cardHeight === null
          ? undefined
          : progress.interpolate({
              inputRange: [0, 1],
              outputRange: [cardHeight, 0],
              extrapolate: 'clamp',
            }),
      marginTop: progress.interpolate({
        inputRange: [0, 1],
        outputRange: [10, 0],
        extrapolate: 'clamp',
      }),
      opacity: progress.interpolate({
        inputRange: [0, 0.65],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    }),
    [cardHeight, progress]
  );

  // 2. Tab visibility pop-out animation (0 = hidden on Profile, 1 = visible on Menu/Cart)
  const appearAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [fullHeaderHeight, setFullHeaderHeight] = useState<number | null>(null);

  useEffect(() => {
    Animated.spring(appearAnim, {
      toValue: visible ? 1 : 0,
      stiffness: 320,
      damping: 28,
      mass: 0.9,
      useNativeDriver: false,
    }).start();
  }, [visible, appearAnim]);

  const outerAppearStyle = useMemo(
    () => ({
      maxHeight: appearAnim.interpolate({
        inputRange: [0, 1],
        // Use exact measured height (fallback to 180 on first frame) so there is zero dead-zone lag
        outputRange: [0, fullHeaderHeight ?? 180],
        extrapolate: 'clamp',
      }),
      opacity: appearAnim.interpolate({
        inputRange: [0, 0.35, 1],
        outputRange: [0, 0, 1],
        extrapolate: 'clamp',
      }),
    }),
    [appearAnim, fullHeaderHeight]
  );

  const innerAppearStyle = useMemo(
    () => ({
      transform: [
        {
          translateY: appearAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [-14, 0],
            extrapolate: 'clamp',
          }),
        },
        {
          scale: appearAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.96, 1],
            extrapolate: 'clamp',
          }),
        },
      ],
    }),
    [appearAnim]
  );

  const { now, status } = useStoreStatus();
  const { distance, inside, canOrderPickup, status: locationStatus } = useGeofenceContext();

  const isDenied = locationStatus === 'denied';
  const outOfRange = canOrderPickup === false;
  const locating = canOrderPickup === null && !isDenied;

  const liveTelemetry = isDenied
    ? {
        headline: 'Location access off',
        sub: 'Tap to open Settings and turn it on',
        icon: 'alert-circle' as const,
        tone: 'warn' as const,
      }
    : locating
    ? {
        headline: 'Acquiring GPS signal…',
        sub: 'Checking distance to store',
        icon: 'compass' as const,
        tone: 'warn' as const,
      }
    : inside
    ? {
        headline: "You're at the store!",
        sub: 'Priority queue • ~2 min prep',
        icon: 'zap' as const,
        tone: 'brand' as const,
      }
    : outOfRange
    ? {
        headline: `${formatDistance(distance!)} away • Out of zone`,
        sub: 'Self-pickup requires being within 3 km',
        icon: 'slash' as const,
        tone: 'danger' as const,
      }
    : {
        headline: `${formatDistance(distance!)} away • In range`,
        sub: 'Ready for self-pickup orders',
        icon: 'check-circle' as const,
        tone: 'brand' as const,
      };

  const palette = {
    brand: {
      bg: colors.brandTint,
      border: colors.brandTint,
      fg: colors.brandDark,
    },
    warn: {
      bg: 'rgba(245, 158, 11, 0.14)',
      border: 'rgba(245, 158, 11, 0.35)',
      fg: colors.warnDark,
    },
    danger: {
      bg: 'rgba(220, 38, 38, 0.10)',
      border: 'rgba(220, 38, 38, 0.35)',
      fg: colors.danger,
    },
  }[liveTelemetry.tone];

  return (
    <>
      <Animated.View
        style={[styles.outerClip, outerAppearStyle]}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        <Animated.View
          style={[styles.header, innerAppearStyle]}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            // Capture the full expanded header height once so maxHeight has zero dead-zone
            if (h > 0 && !collapsed && (fullHeaderHeight === null || h > fullHeaderHeight)) {
              setFullHeaderHeight(h);
            }
          }}
        >
          {/* Compact Top Utility Bar */}
          <View style={styles.topRow}>
            <View style={styles.identityWrap}>
              <View style={styles.greetingRow}>
                <Text style={styles.overlineGreeting} numberOfLines={1}>
                  {GREETINGS[getDaypart(now)].toUpperCase()} • {firstName.toUpperCase()}
                </Text>
                {profile?.isVip && <VipBadge tone="dark" />}
              </View>
              <View style={styles.storeStatusInline}>
                <View style={[styles.dot, { backgroundColor: TONE_DOT[status.tone] }]} />
                <Text style={styles.storeHoursText}>{status.text}</Text>
              </View>
            </View>

            <View style={styles.actionsRight}>
              {/* Dynamic Supabase Wallet Pill */}
<Pressable
                style={styles.walletPill}
                onPress={() => setRewardsOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={
                  pointsLoading ? 'Loading points' : `${points ?? 0} loyalty points, view rewards`
                }
              >
                <Feather name="award" size={14} color={colors.accent} />
                <Text style={styles.walletText}>{pointsLoading ? '...' : points ?? 0}</Text>
              </Pressable>

              <Pressable
                style={[styles.bell, hasReadyOrder && styles.bellActive]}
                onPress={onBellPress}
                accessibilityRole="button"
                accessibilityLabel={
                  hasReadyOrder ? 'Notifications, an order is ready' : 'Notifications'
                }
              >
                <Feather
                  name="bell"
                  size={18}
                  color={hasReadyOrder ? colors.header : colors.onHeader}
                />
                {hasReadyOrder && <View style={styles.bellDot} />}
              </Pressable>
            </View>
          </View>

          {/* Bento Live Store Hub (folds on scroll) */}
          <Animated.View
            style={[styles.foldWrap, foldStyle]}
            pointerEvents={collapsed ? 'none' : 'auto'}
          >
            <View
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                // Lock cardHeight on first valid measurement so it never stutters mid-scroll
                if (h > 0 && cardHeight === null) {
                  setCardHeight(h);
                }
              }}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.bentoCard,
                  pressed && styles.bentoCardPressed,
                ]}
                onPress={() => (isDenied ? Linking.openSettings() : setMapOpen(true))}
                accessibilityRole="button"
              >
                <View style={styles.cardTop}>
                  <View style={styles.storeTitleColumn}>
                    <Text style={styles.pickupTag}>SELF-PICKUP STORE</Text>
                    <Text style={styles.storeName} numberOfLines={1}>
                      {STORE.name}
                    </Text>
                  </View>

                  <View style={styles.mapActionPill}>
                    <Feather name="map-pin" size={13} color={colors.ink} />
                    <Text style={styles.mapActionText}>Stores</Text>
                    <Feather name="chevron-right" size={14} color={colors.muted} />
                  </View>
                </View>

                <View style={[styles.telemetryStrip, { backgroundColor: palette.bg }]}>
                  <Feather name={liveTelemetry.icon} size={14} color={palette.fg} />
                  <View style={styles.telemetryTextWrap}>
                    <Text
                      style={[styles.telemetryHeadline, { color: palette.fg }]}
                      numberOfLines={1}
                    >
                      {liveTelemetry.headline}
                    </Text>
                    <Text style={styles.telemetrySub} numberOfLines={1}>
                      {liveTelemetry.sub}
                    </Text>
                  </View>
                </View>
              </Pressable>
            </View>
          </Animated.View>
        </Animated.View>
      </Animated.View>

<StoreSheet visible={mapOpen} onClose={() => setMapOpen(false)} />
      <RewardsSheet
        visible={rewardsOpen}
        points={points}
        pointsLoading={pointsLoading}
        isVip={!!profile?.isVip}
        onClose={() => setRewardsOpen(false)}
      />
    </>
  );
}

export default memo(HeaderBase);

const styles = StyleSheet.create({
  outerClip: {
    overflow: 'hidden',
    backgroundColor: colors.header,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: colors.header,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  identityWrap: {
    flex: 1,
    gap: 2,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  overlineGreeting: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '800',
    color: colors.onHeaderMuted,
    letterSpacing: 0.8,
  },
  storeStatusInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  storeHoursText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onHeader,
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.headerSoft,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: radius.sm,
    gap: 5,
  },
  walletText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.onHeader,
    minWidth: 20,
    textAlign: 'center',
  },
  bell: {
    backgroundColor: colors.headerSoft,
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellActive: {
    backgroundColor: colors.accent,
  },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  foldWrap: {
    overflow: 'hidden',
  },
  bentoCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 6,
    gap: 6,
  },
  bentoCardPressed: {
    opacity: 0.9,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 4,
    gap: 10,
  },
  storeTitleColumn: {
    flex: 1,
    minWidth: 0,
  },
  pickupTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 0.6,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 1,
  },
  mapActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    gap: 4,
  },
  mapActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  telemetryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.sm,
    gap: 9,
  },
  telemetryTextWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  telemetryHeadline: {
    fontSize: 12,
    fontWeight: '800',
  },
  telemetrySub: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.muted,
    flexShrink: 1,
    textAlign: 'right',
  },
});