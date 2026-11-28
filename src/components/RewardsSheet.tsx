import React, { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import Sheet from './Sheet';

interface Props {
  visible: boolean;
  points: number | null;
  pointsLoading: boolean;
  isVip?: boolean;
  onClose: () => void;
}

interface RewardTier {
  id: string;
  cost: number;
  title: string;
  subtitle: string;
  icon: 'plus-circle' | 'sun' | 'coffee' | 'shopping-bag';
}

// Aligned with your physical menu prices & 5-pts-per-drink E-Stamp math
const REWARD_TIERS: readonly RewardTier[] = [
  {
    id: 'addon',
    cost: 25,
    title: 'Free Drink Add-on',
    subtitle: 'Extra Espresso Shot, Oatside upgrade, Boba, or Coffee Jelly',
    icon: 'plus-circle',
  },
  {
    id: 'cooler',
    cost: 50,
    title: 'Free 16oz Lemonade or Soda',
    subtitle: 'Any drink from our Lemonade Series or Soda Series',
    icon: 'sun',
  },
  {
    id: 'espresso',
    cost: 65,
    title: 'Free 16oz Espresso or Matcha',
    subtitle: 'Any handcrafted Espresso, Non-Espresso, or Matcha-rap drink',
    icon: 'coffee',
  },
  {
    id: 'snack',
    cost: 80,
    title: 'Free Toast or Snack',
    subtitle: 'Garlic Cheese Toast, Hash Browns, Mojos, or Tofu Squares',
    icon: 'shopping-bag',
  },
];

const STAMP_GOAL = 50; // 10 stamps × 5 pts = 50 pts per card cycle
const TOTAL_STAMPS = 10;

function RewardsSheetBase({ visible, points, pointsLoading, isVip, onClose }: Props) {
  const pts = points ?? 0;

  // Cycle every 50 points so the 10-stamp card fills up nicely
  const cyclePoints = pts % STAMP_GOAL;
  const filledStamps =
    pts > 0 && cyclePoints === 0
      ? TOTAL_STAMPS
      : Math.floor(cyclePoints / (STAMP_GOAL / TOTAL_STAMPS));
  const completedCards = Math.floor(pts / STAMP_GOAL);

  // Next milestone target
  const nextTier = REWARD_TIERS.find((t) => pts < t.cost) ?? REWARD_TIERS[REWARD_TIERS.length - 1];
  const ptsNeeded = Math.max(0, nextTier.cost - pts);

  return (
    <Sheet visible={visible} title="E-Stamp Rewards" onClose={onClose}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero E-Stamp Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.overline}>SWEET BREW LOYALTY</Text>
              <View style={styles.ptsRow}>
                <Text style={styles.ptsValue}>{pointsLoading ? '…' : pts}</Text>
                <Text style={styles.ptsUnit}>E-Stamp pts</Text>
              </View>
            </View>
            <View style={styles.cardCycleBadge}>
              <Feather name="award" size={14} color={colors.header} />
              <Text style={styles.cardCycleText}>
                {completedCards > 0 ? `${completedCards}× Completed` : 'Card #1'}
              </Text>
            </View>
          </View>

          {/* 10-Slot Stamp Grid (2 rows of 5) */}
          <View style={styles.stampGrid}>
            {Array.from({ length: TOTAL_STAMPS }, (_, idx) => {
              const active = idx < filledStamps;
              return (
                <View
                  key={idx}
                  style={[styles.stampCircle, active && styles.stampCircleActive]}
                >
                  {active ? (
                    <Feather name="coffee" size={15} color={colors.header} />
                  ) : (
                    <Text style={styles.stampNumber}>{(idx + 1) * 5}</Text>
                  )}
                </View>
              );
            })}
          </View>

          <View style={styles.heroFooter}>
            <Feather
              name={ptsNeeded === 0 ? 'check-circle' : 'zap'}
              size={14}
              color={colors.accent}
            />
            <Text style={styles.heroSub}>
              {ptsNeeded === 0
                ? 'You have unlocked all reward tiers! Redeem at the counter.'
                : `${ptsNeeded} more pts until your next reward (${nextTier.title})`}
            </Text>
          </View>
        </View>

        {/* How to Earn */}
        <Text style={styles.sectionLabel}>How you earn</Text>
        <View style={styles.earnRow}>
          <View style={styles.earnCard}>
            <View style={styles.earnIcon}>
              <Feather name="coffee" size={18} color={colors.brandDark} />
            </View>
            <Text style={styles.earnPts}>+5 pts</Text>
            <Text style={styles.earnTitle}>Every Beverage</Text>
            <Text style={styles.earnDesc}>Espresso, Matcha, Milk, Lemonade & Soda</Text>
          </View>

          <View style={styles.earnCard}>
            <View style={styles.earnIcon}>
              <Feather name="shopping-bag" size={18} color={colors.brandDark} />
            </View>
            <Text style={styles.earnPts}>+10 pts</Text>
            <Text style={styles.earnTitle}>Food & Pastries</Text>
            <Text style={styles.earnDesc}>Mahaw Breakfast, Toasts & Treasures</Text>
          </View>
        </View>

        {/* Rewards Catalog */}
        <Text style={styles.sectionLabel}>Rewards catalog</Text>
        {REWARD_TIERS.map((tier) => {
          const unlocked = pts >= tier.cost;
          const progress = Math.min(1, pts / tier.cost);

          return (
            <View
              key={tier.id}
              style={[styles.tierCard, unlocked && styles.tierCardUnlocked]}
            >
              <View style={styles.tierTop}>
                <View style={[styles.tierIconWrap, unlocked && styles.tierIconWrapUnlocked]}>
                  <Feather
                    name={tier.icon}
                    size={18}
                    color={unlocked ? colors.white : colors.brandDark}
                  />
                </View>

                <View style={styles.tierInfo}>
                  <View style={styles.tierTitleRow}>
                    <Text style={styles.tierTitle}>{tier.title}</Text>
                    <View style={[styles.costPill, unlocked && styles.costPillUnlocked]}>
                      <Text style={[styles.costText, unlocked && styles.costTextUnlocked]}>
                        {tier.cost} pts
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.tierSub}>{tier.subtitle}</Text>
                </View>
              </View>

              {/* Progress bar */}
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.round(progress * 100)}%` },
                    unlocked && styles.barFillUnlocked,
                  ]}
                />
              </View>

              <View style={styles.tierFoot}>
                <Text style={[styles.tierStatus, unlocked && styles.tierStatusUnlocked]}>
                  {unlocked
                    ? 'Ready to claim • Show your Profile to the barista at pickup'
                    : `${tier.cost - pts} pts away`}
                </Text>
              </View>
            </View>
          );
        })}

        {/* VIP Note */}
        <View style={styles.infoBox}>
          <Feather name="star" size={15} color={colors.brandDark} />
          <Text style={styles.infoText}>
            {isVip
              ? 'As a VIP member, you also have Pay at Counter unlocked for all pickup orders.'
              : 'Points are credited automatically as soon as the barista hands over your completed order.'}
          </Text>
        </View>
      </ScrollView>

      <Pressable
        style={({ pressed }) => [styles.doneBtn, pressed && styles.doneBtnPressed]}
        onPress={onClose}
        accessibilityRole="button"
      >
        <Text style={styles.doneBtnText}>Got it</Text>
      </Pressable>
    </Sheet>
  );
}

export default memo(RewardsSheetBase);

const styles = StyleSheet.create({
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  heroCard: {
    backgroundColor: colors.header,
    borderRadius: radius.lg,
    padding: 18,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  overline: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.onHeaderMuted,
    letterSpacing: 1,
  },
  ptsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  ptsValue: {
    fontSize: 34,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -0.5,
  },
  ptsUnit: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.accent,
  },
  cardCycleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
  },
  cardCycleText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.header,
  },
  stampGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginTop: 18,
    marginBottom: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    padding: 12,
    borderRadius: radius.md,
  },
  stampCircle: {
    width: '18%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampCircleActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
    borderStyle: 'solid',
  },
  stampNumber: {
    fontSize: 11,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.35)',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroSub: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.onHeaderMuted,
  },

  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 22,
    marginBottom: 10,
  },

  earnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  earnCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  earnIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  earnPts: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.brandDark,
  },
  earnTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 2,
  },
  earnDesc: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
    lineHeight: 15,
  },

  tierCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tierCardUnlocked: {
    borderColor: colors.brand,
    backgroundColor: colors.brandTintSoft,
  },
  tierTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tierIconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierIconWrapUnlocked: {
    backgroundColor: colors.brand,
  },
  tierInfo: {
    flex: 1,
  },
  tierTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tierTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: colors.ink,
  },
  costPill: {
    backgroundColor: colors.bg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  costPillUnlocked: {
    backgroundColor: colors.brand,
  },
  costText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.muted,
  },
  costTextUnlocked: {
    color: colors.white,
  },
  tierSub: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 16,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginTop: 12,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.brand,
  },
  barFillUnlocked: {
    backgroundColor: colors.brandDark,
  },
  tierFoot: {
    marginTop: 7,
  },
  tierStatus: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.muted,
  },
  tierStatusUnlocked: {
    color: colors.brandDark,
    fontWeight: '800',
  },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.brandTint,
    padding: 12,
    borderRadius: radius.md,
    marginTop: 6,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.brandDark,
    lineHeight: 17,
  },

  doneBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  doneBtnPressed: {
    opacity: 0.9,
  },
  doneBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
});