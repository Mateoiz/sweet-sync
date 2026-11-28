import React, { memo, useEffect, useState, type ComponentProps } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BRANCHES, type Branch } from '../constants/config';
import { useGeofenceContext } from '../context/GeofenceContext';
import { useStoreStatus } from '../hooks/useNow';
import { colors, radius } from '../theme';
import { distanceMeters, formatDistance } from '../utils/geo';
import LocationPromptScreen from './LocationPromptScreen';
import Sheet from './Sheet';

type IconName = ComponentProps<typeof Feather>['name'];
type Tone = 'brand' | 'warn' | 'danger' | 'neutral';

const TONE: Record<Tone, { bg: string; fg: string }> = {
  brand: { bg: colors.brandTint, fg: colors.brandDark },
  warn: { bg: 'rgba(245, 158, 11, 0.14)', fg: colors.warnDark },
  danger: { bg: 'rgba(220, 38, 38, 0.10)', fg: colors.danger },
  neutral: { bg: colors.bg, fg: colors.muted },
};

/* ---------- One branch ---------- */

// Opens the Google Maps app (or the browser if it isn't installed). No API key needed.
const openInMaps = (b: Branch) => {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`;
  Linking.openURL(url).catch(() => {});
};

interface CardProps {
  branch: Branch;
  label: string;
  tone: Tone;
  distance: number | null;
}

const BranchCard = memo(function BranchCard({ branch, label, tone, distance }: CardProps) {
  const t = TONE[tone];
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardText}>
          <Text style={styles.branchName}>{branch.name}</Text>
          <Text style={styles.branchAddr}>{branch.address}</Text>
        </View>
        {distance !== null && <Text style={styles.distance}>{formatDistance(distance)}</Text>}
      </View>
      <View style={styles.cardBottom}>
        <View style={[styles.chip, { backgroundColor: t.bg }]}>
          <Text style={[styles.chipText, { color: t.fg }]}>{label}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.mapsBtn, pressed && styles.mapsBtnPressed]}
          onPress={() => openInMaps(branch)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Open ${branch.name} in Google Maps`}
        >
          <Feather name="navigation" size={13} color={colors.ink} />
          <Text style={styles.mapsBtnText}>Open in Maps</Text>
        </Pressable>
      </View>
    </View>
  );
});

/* ---------- Sheet ---------- */

interface Props {
  visible: boolean;
  onClose: () => void;
}

function StoreSheetBase({ visible, onClose }: Props) {
  const { fix, inside, canOrderPickup, status, orderRadius, start } = useGeofenceContext();
  const { status: store } = useStoreStatus();
  const [showPrompt, setShowPrompt] = useState(false);

  // Never auto-open the permission prompt. The button is the only trigger.
  useEffect(() => {
    if (!visible) setShowPrompt(false);
  }, [visible]);

  const missingPermission = status === 'denied' || status === 'error' || status === 'idle';
  const locating = !missingPermission && canOrderPickup === null;
  const radiusKm = orderRadius / 1000;

  let banner: { icon: IconName; tone: Tone; text: string };
  if (missingPermission) {
    banner = {
      icon: 'alert-circle',
      tone: 'warn',
      text: 'Location is off. Turn it on to see which stores you can order from.',
    };
  } else if (locating) {
    banner = { icon: 'compass', tone: 'warn', text: 'Finding your location…' };
  } else if (inside) {
    banner = { icon: 'check-circle', tone: 'brand', text: "You're at the store! Ready for pickup." };
  } else if (canOrderPickup === false) {
    banner = {
      icon: 'slash',
      tone: 'danger',
      text: `You're outside the pickup area. Move within ${radiusKm} km of an available store to order.`,
    };
  } else {
    banner = {
      icon: 'check-circle',
      tone: 'brand',
      text: `You're within ${radiusKm} km. Self-pickup is available.`,
    };
  }

  const stateOf = (b: Branch): CardProps => {
    const distance = fix ? distanceMeters(fix, b) : null;
    if (!b.orderable) return { branch: b, label: 'Coming soon', tone: 'neutral', distance };
    if (distance === null) {
      return {
        branch: b,
        label: missingPermission ? 'Location off' : 'Locating…',
        tone: 'warn',
        distance,
      };
    }
    if (distance > orderRadius) return { branch: b, label: 'Out of range', tone: 'danger', distance };
    if (!store.open) return { branch: b, label: 'Closed right now', tone: 'warn', distance };
    return { branch: b, label: 'Pickup available', tone: 'brand', distance };
  };

  const bt = TONE[banner.tone];

  return (
    <Sheet visible={visible} title="Pickup stores" onClose={onClose}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.banner, { backgroundColor: bt.bg }]}>
          <Feather name={banner.icon} size={16} color={bt.fg} />
          <Text style={[styles.bannerText, { color: bt.fg }]}>{banner.text}</Text>
        </View>

        <Text style={styles.label}>Our stores</Text>
        {BRANCHES.map((b) => {
          const s = stateOf(b);
          return <BranchCard key={b.id} {...s} />;
        })}

        <Text style={styles.note}>
          Self-pickup orders are only available within {radiusKm} km of an available store.
        </Text>
      </ScrollView>

      <Pressable
        style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
        onPress={missingPermission ? () => setShowPrompt(true) : onClose}
        accessibilityRole="button"
      >
        <Feather
          name={missingPermission ? 'map-pin' : 'check'}
          size={16}
          color={colors.white}
        />
        <Text style={styles.ctaText}>{missingPermission ? 'Turn on location' : 'Done'}</Text>
      </Pressable>

      {/* Rendered inside the sheet so iOS can present it on top of this modal */}
      <Modal
        visible={showPrompt}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowPrompt(false)}
      >
        <LocationPromptScreen
          onDone={() => {
            setShowPrompt(false);
            start(); // begin tracking right after the user allows
          }}
        />
      </Modal>
    </Sheet>
  );
}

export default memo(StoreSheetBase);

const styles = StyleSheet.create({
  scroll: {
    flexShrink: 1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 22,
    marginBottom: 10,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardText: {
    flex: 1,
    minWidth: 0,
  },
  branchName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
  },
  branchAddr: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 17,
  },
  distance: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.ink,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  mapsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bg,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
  },
  mapsBtnPressed: {
    opacity: 0.8,
  },
  mapsBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.ink,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  note: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 17,
    marginTop: 6,
    marginBottom: 8,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 15,
    marginTop: 12,
  },
  ctaPressed: {
    opacity: 0.9,
  },
  ctaText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
});