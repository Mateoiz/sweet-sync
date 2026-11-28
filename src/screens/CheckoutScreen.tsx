import React, {
  memo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STORE } from '../constants/config';
import { PAYMENT_ACCOUNTS } from '../constants/payment';
import { useGeofenceContext } from '../context/GeofenceContext';
import { useStoreStatus } from '../hooks/useNow';
import { colors, radius } from '../theme';
import type { CartItem, PaymentInput, PaymentMethod } from '../types';
import { formatDistance } from '../utils/geo';
import { OPENS_AT_LABEL, prepMinutes, prepMs } from '../utils/shop';
import { verifyReceiptImage, type ReceiptCheckResult } from '../utils/ReceiptCheck';
import { formatClock } from '../utils/time';
type IconName = ComponentProps<typeof Feather>['name'];
type ScrollHandle = ComponentRef<typeof ScrollView>;
type Tone = 'brand' | 'warn' | 'danger';

const TONE: Record<Tone, { bg: string; fg: string }> = {
  brand: { bg: colors.brandTint, fg: colors.brandDark },
  warn: { bg: 'rgba(245, 158, 11, 0.14)', fg: colors.warnDark },
  danger: { bg: 'rgba(220, 38, 38, 0.10)', fg: colors.danger },
};

async function compressReceipt(uri: string, width?: number): Promise<string> {
  const actions: ImageManipulator.Action[] =
    width && width > 1080 ? [{ resize: { width: 1080 } }] : [];

  const result = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: 0.72,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return result.uri;
}

/* ---------- Small pieces ---------- */

function Section({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Feather name={icon} size={15} color={colors.brandDark} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const ItemRow = memo(function ItemRow({ item, last }: { item: CartItem; last: boolean }) {
  return (
    <View style={[styles.itemRow, !last && styles.itemDivider]}>
      {item.drink.image ? (
        <Image
          source={item.drink.image}
          style={styles.thumb}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty]}>
          <Feather name="coffee" size={18} color={colors.mutedLight} />
        </View>
      )}
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={2}>
          {item.drink.name}
        </Text>
        <Text style={styles.itemMeta}>
          ₱ {item.unitPrice.toFixed(2)} × {item.quantity}
        </Text>
      </View>
      <Text style={styles.itemPrice}>₱ {(item.unitPrice * item.quantity).toFixed(2)}</Text>
    </View>
  );
});

interface OptionProps {
  method: PaymentMethod;
  title: string;
  subtitle: string;
  icon: IconName;
  selected: boolean;
  disabled?: boolean;
  last?: boolean;
  onSelect: (method: PaymentMethod) => void;
}

const PaymentOption = memo(function PaymentOption({
  method,
  title,
  subtitle,
  icon,
  selected,
  disabled,
  last,
  onSelect,
}: OptionProps) {
  return (
    <Pressable
      style={[styles.option, selected && styles.optionSelected, disabled && styles.optionDisabled, last && styles.optionLast]}
      onPress={() => onSelect(method)}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      accessibilityLabel={`${title}. ${subtitle}`}
    >
      <Feather
        name={disabled ? 'lock' : icon}
        size={18}
        color={selected ? colors.brandDark : colors.body}
      />
      <View style={styles.optionText}>
        <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>{title}</Text>
        <Text style={styles.optionSub}>{subtitle}</Text>
      </View>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected && <View style={styles.radioDot} />}
      </View>
    </Pressable>
  );
});

function SummaryRow({
  label,
  value,
  valueStyle,
}: {
  label: string;
  value: string;
  valueStyle?: object;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, valueStyle]}>{value}</Text>
    </View>
  );
}

/* ---------- Screen ---------- */

interface Props {
  items: CartItem[];
  total: number;
  pointsEarned: number;
  isVip: boolean;
  /** true while the order is being sent to the server */
  placing: boolean;
  onBack: () => void;
  onPlaceOrder: (payment: PaymentInput) => void;
}

function CheckoutScreenBase({ items, total, pointsEarned, isVip, placing, onBack, onPlaceOrder }: Props) {
  const insets = useSafeAreaInsets();
  const { now, status } = useStoreStatus();
  const { distance, inside, canOrderPickup: pickupAllowed } = useGeofenceContext();

const scrollRef = useRef<ScrollHandle>(null);
  const checkSeq = useRef(0);
  const [method, setMethod] = useState<PaymentMethod>('gcash');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptCheck, setReceiptCheck] = useState<ReceiptCheckResult | null>(null);
  const [checkingReceipt, setCheckingReceipt] = useState(false);
  const [picking, setPicking] = useState(false);

  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  const clearReceipt = () => {
    checkSeq.current += 1;
    setReceiptUri(null);
    setReceiptCheck(null);
    setCheckingReceipt(false);
  };

  const selectMethod = (m: PaymentMethod) => {
    setMethod(m);
    clearReceipt();
  };

  const pickReceipt = async () => {
    if (picking || placing) return;
    setPicking(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Photo access needed',
          'Please allow photo library access in your settings to upload your payment receipt.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        const asset = result.assets[0];
        const compressedUri = await compressReceipt(asset.uri, asset.width);
        const seq = ++checkSeq.current;

        setReceiptUri(compressedUri);
        setReceiptCheck(null);

        if (method !== 'counter') {
          setCheckingReceipt(true);
          verifyReceiptImage(compressedUri, total, method)
            .then((res) => {
              if (checkSeq.current === seq) setReceiptCheck(res);
            })
            .catch(() => {
              if (checkSeq.current === seq) setReceiptCheck(null);
            })
            .finally(() => {
              if (checkSeq.current === seq) setCheckingReceipt(false);
            });
        }
      }
    } finally {
      setPicking(false);
    }
  };

  const needsReceipt = method !== 'counter';
  const account = method === 'counter' ? null : PAYMENT_ACCOUNTS[method];
  const receiptValid = !needsReceipt || Boolean(receiptUri);

  // The first thing stopping the order, shown above the button
  let blocker: string | null = null;
  if (!status.open) blocker = `Store is closed. Orders open at ${OPENS_AT_LABEL}.`;
  else if (pickupAllowed === false) blocker = "You're outside the pickup area. Move closer to order.";
  else if (pickupAllowed == null) blocker = 'Checking your location…';
  else if (!receiptValid) blocker = 'Upload a screenshot of your payment receipt.';

  const canSubmit = !placing && blocker === null;

  const submit = () => {
    if (!canSubmit) return;
    onPlaceOrder({
      method,
      receiptUri: needsReceipt ? (receiptUri ?? undefined) : undefined,
    });
  };

  // Pickup location chip
  let loc: { tone: Tone; icon: IconName; text: string };
  if (inside) {
    loc = { tone: 'brand', icon: 'zap', text: "You're at the store" };
  } else if (pickupAllowed == null) {
    loc = { tone: 'warn', icon: 'compass', text: 'Finding your location…' };
  } else if (pickupAllowed === false) {
    loc = { tone: 'danger', icon: 'slash', text: `${formatDistance(distance ?? 0)} away • Out of range` };
  } else {
    loc = { tone: 'brand', icon: 'check-circle', text: `${formatDistance(distance ?? 0)} away • Pickup available` };
  }
  const lt = TONE[loc.tone];

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          onPress={onBack}
          disabled={placing}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back to bag"
        >
          <Feather name="arrow-left" size={20} color={colors.onHeader} />
        </Pressable>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Pickup */}
        <Section icon="map-pin" title="Pickup location">
          <Text style={styles.storeName}>{STORE.name}</Text>
          <Text style={styles.storeAddr}>{STORE.address}</Text>
          <View style={[styles.chip, { backgroundColor: lt.bg }]}>
            <Feather name={loc.icon} size={13} color={lt.fg} />
            <Text style={[styles.chipText, { color: lt.fg }]}>{loc.text}</Text>
          </View>
          {status.open && (
            <View style={styles.eta}>
              <Feather name="clock" size={14} color={colors.muted} />
              <Text style={styles.etaText}>
                Ready by about {formatClock(now + prepMs(count))} ({prepMinutes(count)} min prep)
              </Text>
            </View>
          )}
        </Section>

        {/* Items */}
        <Section icon="shopping-bag" title={`Order summary • ${count} ${count === 1 ? 'item' : 'items'}`}>
          {items.map((item, i) => (
            <ItemRow key={item.cartId} item={item} last={i === items.length - 1} />
          ))}
        </Section>

        {/* Payment */}
        <Section icon="credit-card" title="Payment method">
          <PaymentOption
            method="gcash"
            title="GCash"
            subtitle="GCash-to-GCash transfer"
            icon="smartphone"
            selected={method === 'gcash'}
            onSelect={selectMethod}
          />
          <PaymentOption
            method="bank"
            title="Bank transfer"
            subtitle="Bank-to-bank transfer"
            icon="credit-card"
            selected={method === 'bank'}
            onSelect={selectMethod}
          />
          <PaymentOption
            method="counter"
            title="Pay at counter"
            subtitle={isVip ? 'Pay when you pick up' : 'VIP accounts only'}
            icon="coffee"
            selected={method === 'counter'}
            disabled={!isVip}
            last
            onSelect={selectMethod}
          />

          {account && (
            <View style={styles.payBox}>
              <Text style={styles.stepLine}>
                1. Send <Text style={styles.bold}>₱ {total.toFixed(2)}</Text> to this {account.label}{' '}
                account:
              </Text>
              <View style={styles.acct}>
                <Text style={styles.acctName}>{account.accountName}</Text>
                <Text style={styles.acctNumber} selectable>
                  {account.accountNumber}
                </Text>
              </View>

              <Text style={styles.stepLine}>2. Upload a screenshot of your payment receipt:</Text>

              {receiptUri ? (
                <View style={styles.previewWrap}>
                  <Image
                    source={{ uri: receiptUri }}
                    style={styles.previewImage}
                    contentFit="contain"
                  />
                  <View style={styles.previewActions}>
                    <Pressable
                      style={({ pressed }) => [styles.previewBtn, pressed && styles.pressed]}
                      onPress={pickReceipt}
                      disabled={picking || placing}
                      accessibilityRole="button"
                      accessibilityLabel="Replace receipt screenshot"
                    >
                      <Feather name="refresh-cw" size={14} color={colors.brandDark} />
                      <Text style={styles.previewBtnText}>Replace</Text>
                    </Pressable>
<Pressable
                      style={({ pressed }) => [styles.previewBtn, styles.previewBtnDanger, pressed && styles.pressed]}
onPress={clearReceipt}
                      disabled={placing}
                      accessibilityRole="button"
                      accessibilityLabel="Remove receipt screenshot"
                    >
                      <Feather name="trash-2" size={14} color={colors.danger} />
                      <Text style={[styles.previewBtnText, styles.previewBtnDangerText]}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  style={({ pressed }) => [styles.dropbox, pressed && styles.pressed]}
                  onPress={pickReceipt}
                  disabled={picking || placing}
                  accessibilityRole="button"
                  accessibilityLabel="Upload payment receipt screenshot"
                >
                  {picking ? (
                    <ActivityIndicator color={colors.brand} />
                  ) : (
                    <>
                      <View style={styles.dropboxIcon}>
                        <Feather name="upload-cloud" size={22} color={colors.brandDark} />
                      </View>
                      <Text style={styles.dropboxTitle}>Tap to upload receipt screenshot</Text>
                      <Text style={styles.dropboxSub}>
                        Make sure the amount and reference number are clearly visible
                      </Text>
                    </>
                  )}
                </Pressable>
              )}

{checkingReceipt && (
                <View style={styles.checkPill}>
                  <ActivityIndicator size="small" color={colors.brandDark} />
                  <Text style={styles.checkText}>Checking receipt amount…</Text>
                </View>
              )}

              {!checkingReceipt && receiptCheck && receiptCheck.status !== 'unavailable' && (
                <View
                  style={[
                    styles.checkPill,
                    receiptCheck.status === 'matched' ? styles.checkOk : styles.checkWarn,
                  ]}
                >
                  <Feather
                    name={receiptCheck.status === 'matched' ? 'check-circle' : 'alert-triangle'}
                    size={14}
                    color={receiptCheck.status === 'matched' ? colors.brandDark : colors.warnDark}
                  />
                  <Text
                    style={[
                      styles.checkText,
                      { color: receiptCheck.status === 'matched' ? colors.brandDark : colors.warnDark },
                    ]}
                  >
                    {receiptCheck.message}
                  </Text>
                </View>
              )}

              <Text style={styles.hint}>
                Our barista verifies your payment using this screenshot. Blurry, edited, or reused
                receipts are rejected.
              </Text>
            </View>
          )}

          {method === 'counter' && (
            <View style={styles.payBox}>
              <Text style={styles.stepLine}>
                Pay at the counter when you collect your order. This option is reserved for VIP
                accounts.
              </Text>
            </View>
          )}
        </Section>

        {/* Totals */}
        <Section icon="file-text" title="Payment details">
          <SummaryRow label="Merchandise subtotal" value={`₱ ${total.toFixed(2)}`} />
          <SummaryRow label="Pickup fee" value="Free" valueStyle={styles.free} />
          <SummaryRow label="E-Stamp Points" value={`+${pointsEarned} pts`} valueStyle={styles.pts} />
          <View style={styles.totalDivider} />
          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total payment</Text>
            <Text style={styles.totalValue}>₱ {total.toFixed(2)}</Text>
          </View>
        </Section>
      </ScrollView>

      {/* Sticky place-order bar */}
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        {blocker && !placing && (
          <View style={styles.blocker}>
            <Feather name="alert-circle" size={14} color={colors.closedIcon} />
            <Text style={styles.blockerText}>{blocker}</Text>
          </View>
        )}
        <View style={styles.barRow}>
          <View style={styles.barTotalWrap}>
            <Text style={styles.barLabel}>Total payment</Text>
            <Text style={styles.barTotal}>₱ {total.toFixed(2)}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.placeBtn,
              !canSubmit && styles.placeBtnDisabled,
              pressed && canSubmit && styles.pressed,
            ]}
            onPress={submit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit, busy: placing }}
          >
            {placing ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.placeBtnText}>Place Order</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default memo(CheckoutScreenBase);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  pressed: {
    opacity: 0.85,
  },
  bold: {
    fontWeight: '800',
    color: colors.ink,
  },

  /* header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: colors.header,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.headerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.onHeader,
    letterSpacing: -0.2,
  },
  headerSpacer: {
    width: 38,
  },

  /* body */
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  section: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 12,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },

  /* pickup */
  storeName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
  },
  storeAddr: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 17,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    marginTop: 10,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  eta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  etaText: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '500',
  },

  /* items */
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  itemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.border,
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  itemMeta: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 3,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.brand,
  },

  /* payment */
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 8,
  },
  optionLast: {
    marginBottom: 0,
  },
  optionSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brandTintSoft,
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  optionTitleSelected: {
    color: colors.brandDark,
  },
  optionSub: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 1,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.brand,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand,
  },
  payBox: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 12,
  },
  stepLine: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.body,
  },
  acct: {
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
    marginBottom: 14,
  },
  acctName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.ink,
  },
  acctNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.brandDark,
    letterSpacing: 0.5,
    marginTop: 2,
  },

  /* receipt dropbox */
  dropbox: {
    marginTop: 8,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropboxIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  dropboxTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'center',
  },
  dropboxSub: {
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 15,
  },
  previewWrap: {
    marginTop: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 220,
    backgroundColor: colors.bg,
  },
  previewActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  previewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  previewBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brandDark,
  },
  previewBtnDanger: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  previewBtnDangerText: {
    color: colors.danger,
  },
checkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radius.sm,
    marginTop: 8,
    backgroundColor: colors.card,
  },
  checkOk: {
    backgroundColor: colors.brandTint,
  },
  checkWarn: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  checkText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
    lineHeight: 16,
  },
  hint: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 8,
    lineHeight: 16,
  },
  /* totals */
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.body,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  free: {
    color: colors.brandDark,
  },
  pts: {
    color: colors.brandDark,
    fontWeight: '800',
  },
  totalDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: 8,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.ink,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.brand,
  },

  /* bottom bar */
  bar: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  blocker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.closedBg,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  blockerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.closedText,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  barTotalWrap: {
    flex: 1,
    minWidth: 0,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  barTotal: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 1,
  },
  placeBtn: {
    minWidth: 150,
    height: 50,
    paddingHorizontal: 24,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeBtnDisabled: {
    backgroundColor: colors.mutedLight,
  },
  placeBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
});