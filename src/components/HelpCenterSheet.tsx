import React, { memo, useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { CLOSE_MIN, GEOFENCE, OPEN_MIN, STORE } from '../constants/config';
import { colors } from '../theme';
import Sheet from './Sheet';
import { SettingsGroup, SettingsRow } from './SettingsRow';

// TODO: replace with your real support address
const SUPPORT_EMAIL = 'support@sweetbrew.example';

const fmt = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

const FAQS: readonly { q: string; a: string }[] = [
  {
    q: 'When are you open?',
    a: `We're open from ${fmt(OPEN_MIN)} to ${fmt(CLOSE_MIN)}. You can build your bag any time, but checkout only works while the store is open.`,
  },
  {
    q: "Why can't I check out?",
    a: `Checkout needs three things: items in your cart, the store to be open, and you to be within ${GEOFENCE.orderRadiusM / 1000} km of the store. Check the header card to see your distance.`,
  },
  {
    q: 'Why do you need my location?',
    a: 'We use it to verify your pickup zone and to let the baristas know when you arrive, so your drink is ready when you walk in. You can turn it on or off in App settings.',
  },
  {
    q: 'How does self-pickup work?',
    a: `Place your order, then head to ${STORE.name}. You can follow it under Active Orders on your profile.`,
  },
];

interface FaqProps {
  index: number;
  q: string;
  a: string;
  open: boolean;
  last: boolean;
  onToggle: (index: number) => void;
}

const FaqItem = memo(function FaqItem({ index, q, a, open, last, onToggle }: FaqProps) {
  return (
    <View style={!last && styles.divider}>
      <Pressable
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
        onPress={() => onToggle(index)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.q}>{q}</Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </Pressable>
      {open && <Text style={styles.a}>{a}</Text>}
    </View>
  );
});

interface Props {
  visible: boolean;
  onClose: () => void;
}

function HelpCenterSheetBase({ visible, onClose }: Props) {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Start collapsed each time the sheet opens
  useEffect(() => {
    if (!visible) setOpenFaq(null);
  }, [visible]);

  const toggle = useCallback((i: number) => setOpenFaq((cur) => (cur === i ? null : i)), []);

  return (
    <Sheet visible={visible} title="Help center" onClose={onClose}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.label, styles.labelFirst]}>Frequently asked</Text>
        <SettingsGroup>
          {FAQS.map((f, i) => (
            <FaqItem
              key={f.q}
              index={i}
              q={f.q}
              a={f.a}
              open={openFaq === i}
              last={i === FAQS.length - 1}
              onToggle={toggle}
            />
          ))}
        </SettingsGroup>

        <Text style={styles.label}>Still need help?</Text>
        <SettingsGroup>
          <SettingsRow
            icon="mail"
            label="Contact support"
            onPress={() =>
              Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Sweet%20Brew%20app%20support`)
            }
            last
          />
        </SettingsGroup>
      </ScrollView>
    </Sheet>
  );
}

export default memo(HelpCenterSheetBase);

const styles = StyleSheet.create({
  scroll: {
    flexShrink: 1,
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
  labelFirst: {
    marginTop: 0,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pressed: {
    opacity: 0.85,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  q: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  a: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.body,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
});