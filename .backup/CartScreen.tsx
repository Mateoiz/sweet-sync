import React, { memo, useCallback, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import DrinkImage from '../components/DrinkImage';
import { PAYMENT_ACCOUNTS, REF_RULES } from '../constants/payment';
import { useStoreStatus } from '../hooks/useNow';
import { NAV_CLEARANCE, colors, radius } from '../theme';
import type { CartItem, PaymentInput, PaymentMethod } from '../types';
import { OPENS_AT_LABEL, prepMinutes, prepMs } from '../utils/shop';
import { formatClock } from '../utils/time';

type IconName = ComponentProps<typeof Feather>['name'];

/* ---------- Cart row ---------- */

interface RowProps {
  item: CartItem;
  onChangeQty: (cartId: string, delta: number) => void;
}

const CartRow = memo(function CartRow({ item, onChangeQty }: RowProps) {
  const dec = useCallback(() => onChangeQty(item.cartId, -1), [onChangeQty, item.cartId]);
  const inc = useCallback(() => onChangeQty(item.cartId, 1), [onChangeQty, item.cartId]);

  return (
    <View style={styles.row}>
      <DrinkImage uri={item.drink.image} />
      <View style={styles.rowInfo}>
        <Text style={styles.name}>{item.drink.name}</Text>
        <Text style={styles.desc} numberOfLines={1}>
          {item.drink.category} • Standard Size
        </Text>
        <Text style={styles.price}>₱ {(item.unitPrice * item.quantity).toFixed(2)}</Text>
      </View>
      <View style={styles.qtyRow}>
        <Pressable
          style={styles.qtyBtn}
          onPress={dec}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Remove one ${item.drink.name}`}
        >
          <Feather name="minus" size={14} color={colors.ink} />
        </Pressable>
        <Text style={styles.qtyNum}>{item.quantity}</Text>
        <Pressable
          style={styles.qtyBtn}
          onPress={inc}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Add one ${item.drink.name}`}
        >
          <Feather name="plus" size={14} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
});

/* ---------- Payment method option ---------- */

interface OptionProps {
  method: PaymentMethod;
  title: string;
  subtitle: string;
  icon: IconName;
  selected: boolean;
  disabled?: boolean;
  onSelect: (method: PaymentMethod) => void;
}

const PaymentOption = memo(function PaymentOption({
  method,
  title,
  subtitle,
  icon,
  selected,
  disabled,
  onSelect,
}: OptionProps) {
  return (
    <Pressable
      style={[styles.option, selected && styles.optionSelected, disabled && styles.optionDisabled]}
      onPress={() => onSelect(method)}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      accessibilityLabel={`${title}. ${subtitle}`}
    >
      <Feather name={disabled ? 'lock' : icon} size={18} color={selected ? colors.brandDark : colors.body} />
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

/* ---------- Screen ---------- */

interface Props {
  items: CartItem[];
  count: number;
  total: number;
  pointsEarned: number;
  isVip: boolean;
  /** true = inside pickup area, false = outside, null/undefined = still locating */
  pickupAllowed: boolean | null | undefined;
  onChangeQty: (cartId: string, delta: number) => void;
  onCheckout: (payment: PaymentInput) => void;
}

function CartScreenBase({
  items,
  count,
  total,
  pointsEarned,
  isVip,
  pickupAllowed,
  onChangeQty,
  onCheckout,
}: Props) {
  const { now, status } = useStoreStatus();
  const [method, setMethod] = useState<PaymentMethod>('gcash');
  const [refNo, setRefNo] = useState('');
  const selectMethod = useCallback((m: PaymentMethod) => {
    setMethod(m);
    setRefNo(''); // each method has its own reference rules
  }, []);

  const needsRef = method !== 'counter';
  const rule = method === 'counter' ? null : REF_RULES[method];
  const cleanRef = rule ? rule.sanitize(refNo) : '';
  const refValid = !rule || cleanRef.length >= rule.minLength;
  const outsideArea = pickupAllowed === false;
  const locating = pickupAllowed == null;
  const canSubmit = status.open && pickupAllowed === true && refValid;
  const account = method === 'counter' ? null : PAYMENT_ACCOUNTS[method];

  let buttonLabel: string;
  if (!status.open) buttonLabel = `Store closed • opens at ${OPENS_AT_LABEL}`;
  else if (outsideArea) buttonLabel = 'Pick up unavailable';
  else if (locating) buttonLabel = 'Checking your location…';
  else if (!refValid) {
    buttonLabel =
      rule && rule.minLength === rule.maxLength
        ? `Enter the ${rule.minLength}-digit reference number`
        : 'Enter your payment reference number';
  }
  else buttonLabel = `Place Order • ₱ ${total.toFixed(2)}`;

  const submit = () => {
    if (!canSubmit) return;
    onCheckout({ method, refNo: needsRef ? cleanRef : undefined });
  };

  return (
<ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
    >
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="shopping-bag" size={44} color={colors.mutedLight} />
          <Text style={styles.emptyText}>Your bag is currently empty.</Text>
        </View>
      ) : (
        <>
          {items.map((item) => (
            <CartRow key={item.cartId} item={item} onChangeQty={onChangeQty} />
          ))}

          <View style={styles.pointsBox}>
            <Feather name="award" size={16} color={colors.brandDark} />
            <Text style={styles.pointsText}>
              You will earn <Text style={styles.bold}>+{pointsEarned} E-Stamp Points</Text> with this
              order!
            </Text>
          </View>

          <Text style={styles.subTitle}>Payment</Text>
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
            onSelect={selectMethod}
          />

          {account && (
            <View style={styles.payBox}>
              <Text style={styles.payLine}>
                Send <Text style={styles.bold}>₱ {total.toFixed(2)}</Text> to:
              </Text>
              <Text style={styles.payAccount}>{account.accountName}</Text>
              <Text style={styles.payNumber}>{account.accountNumber}</Text>

              <Text style={styles.inputLabel}>Reference number</Text>
              <TextInput
                style={styles.input}
                value={refNo}
                onChangeText={(t) => setRefNo(rule ? rule.sanitize(t) : t)}
                placeholder={rule?.placeholder}
                placeholderTextColor={colors.mutedLight}
                keyboardType={rule?.keyboard}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={24}
                returnKeyType="done"
                accessibilityLabel="Payment reference number"
              />
              {rule && (
                <Text style={[styles.hint, refNo.length > 0 && !refValid && styles.hintWarn]}>
                  {rule.hint} ({cleanRef.length}/{rule.maxLength})
                </Text>
              )}
              <Text style={styles.hint}>
                Our barista verifies your payment using this number. Invalid or reused references are
                rejected.
              </Text>
            </View>
          )}

          {method === 'counter' && (
            <Text style={styles.hint}>
              Pay at the counter when you collect your order. This option is reserved for VIP accounts.
            </Text>
          )}

          {status.open && (
            <View style={styles.eta}>
              <Feather name="clock" size={14} color={colors.muted} />
              <Text style={styles.etaText}>
                Estimated ready by {formatClock(now + prepMs(count))} ({prepMinutes(count)} min prep)
              </Text>
            </View>
          )}

          {outsideArea && status.open && (
            <View style={styles.blocked}>
              <Feather name="map-pin" size={16} color={colors.closedIcon} />
              <Text style={styles.blockedText}>
                Pick up option is unavailable. You're outside our pickup area, so move closer to order.
              </Text>
            </View>
          )}

          <Pressable
            style={[styles.checkout, !canSubmit && styles.checkoutDisabled]}
            onPress={submit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
          >
            <Text style={styles.checkoutText}>{buttonLabel}</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

export default memo(CartScreenBase);

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    paddingHorizontal: 20,
  },
content: {
    paddingTop: 16,
    paddingBottom: NAV_CLEARANCE,
  },
  subTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textSoft,
    marginTop: 6,
    marginBottom: 10,
  },
  bold: {
    fontWeight: '800',
  },
  row: {
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 20,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowInfo: {
    flex: 1,
    marginHorizontal: 14,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 3,
  },
  desc: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 6,
  },
  price: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.brand,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyBtn: {
    backgroundColor: colors.bg,
    padding: 6,
    borderRadius: 8,
  },
  qtyNum: {
    fontWeight: '700',
    fontSize: 14,
  },
  pointsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandTint,
    padding: 12,
    borderRadius: radius.md,
    gap: 8,
    marginBottom: 12,
  },
  pointsText: {
    flex: 1,
    fontSize: 12,
    color: colors.brandDark,
    fontWeight: '600',
  },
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
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    marginTop: 4,
    marginBottom: 8,
  },
  payLine: {
    fontSize: 12,
    color: colors.muted,
  },
  payAccount: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 4,
  },
  payNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.brandDark,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSoft,
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  hint: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 8,
    lineHeight: 16,
  },
    hintWarn: {
    color: colors.closedText,
    fontWeight: '700',
  },
  eta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 8,
  },
  etaText: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '500',
  },
  blocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.closedBg,
    padding: 12,
    borderRadius: radius.md,
    marginTop: 4,
  },
  blockedText: {
    flex: 1,
    color: colors.closedText,
    fontSize: 12,
    fontWeight: '600',
  },
  checkout: {
    backgroundColor: colors.brand,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  checkoutDisabled: {
    backgroundColor: colors.mutedLight,
  },
  checkoutText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: colors.muted,
    marginTop: 10,
    fontSize: 14,
  },
});
