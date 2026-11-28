import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ConfirmDialog from '../components/ConfirmDialog';
import StaffHistoryList from '../components/StaffHistoryList';
import { useAuth } from '../context/AuthContext';
import { useMinute } from '../hooks/useNow';
import { useStaffOrders } from '../hooks/useStaffOrders';
import type { StaffOrder } from '../lib/staff';
import { colors, radius } from '../theme';
import { PAYMENT_LABEL, orderCode } from '../utils/order';
import { timeAgo } from '../utils/time';

type QueueKey = 'pending' | 'preparing' | 'ready';
type TabKey = QueueKey | 'history';

const TABS: readonly { key: TabKey; label: string }[] = [
  { key: 'pending', label: 'New' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'history', label: 'History' },
];

const EMPTY_TEXT: Record<QueueKey, string> = {
  pending: 'No new orders right now.',
  preparing: 'Nothing is being prepared.',
  ready: 'No orders waiting for pickup.',
};

function distanceLabel(o: StaffOrder): string | null {
  if (o.insideZone) return 'At store';
  if (o.distanceM == null) return null;
  return o.distanceM >= 1000 ? `${(o.distanceM / 1000).toFixed(1)} km` : `${o.distanceM} m`;
}

/* ---------- Full-screen receipt inspector ---------- */

interface ReceiptModalProps {
  order: StaffOrder | null;
  busy: boolean;
  onClose: () => void;
  onApprove: (id: string) => void;
  onAskReject: (order: StaffOrder) => void;
}

const ReceiptModal = memo(function ReceiptModal({
  order,
  busy,
  onClose,
  onApprove,
  onAskReject,
}: ReceiptModalProps) {
  const insets = useSafeAreaInsets();
  const [imgLoading, setImgLoading] = useState(true);

  if (!order) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        {/* Top bar: expected payment at a glance */}
        <View style={[styles.modalHeader, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
          <View style={styles.modalHeaderInfo}>
            <Text style={styles.modalCode} numberOfLines={1} ellipsizeMode="tail">
              {orderCode(order.id)} • {order.customerName}
            </Text>
            <Text style={styles.modalAmount} numberOfLines={1} adjustsFontSizeToFit>
              {PAYMENT_LABEL[order.paymentMethod]} • ₱{order.total.toFixed(2)}
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.modalClose, pressed && styles.dim]}
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close receipt"
          >
            <Feather name="x" size={20} color={colors.white} />
          </Pressable>
        </View>

        {/* Receipt image */}
        <View style={styles.modalImageWrap}>
          {order.paymentReceiptUrl ? (
            <>
              <Image
                source={{ uri: order.paymentReceiptUrl }}
                style={styles.modalImage}
                contentFit="contain"
                transition={150}
                onLoadStart={() => setImgLoading(true)}
                onLoadEnd={() => setImgLoading(false)}
                onError={(e) => {
                  console.error('[RECEIPT MODAL ERROR]', order.paymentReceiptUrl, e.error);
                  setImgLoading(false);
                }}
              />
              {imgLoading && (
                <View style={styles.modalLoader}>
                  <ActivityIndicator size="large" color={colors.white} />
                </View>
              )}
            </>
          ) : (
            <View style={styles.modalEmpty}>
              <Feather name="image" size={36} color={colors.mutedLight} />
              <Text style={styles.modalEmptyText}>No receipt attached</Text>
            </View>
          )}
        </View>

        {/* Bottom quick actions */}
        {order.status === 'pending' && order.paymentMethod !== 'counter' && (
          <View style={[styles.modalFooter, { paddingBottom: Math.max(insets.bottom, 14) + 4 }]}>
            <Pressable
              style={({ pressed }) => [styles.btn, styles.btnDangerModal, (pressed || busy) && styles.dim]}
              onPress={() => {
                onClose();
                onAskReject(order);
              }}
              disabled={busy}
              accessibilityRole="button"
            >
              <Feather name="x" size={16} color={colors.white} />
              <Text style={styles.btnText} numberOfLines={1}>Reject</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.btn, styles.btnSuccess, styles.btnGrow, (pressed || busy) && styles.dim]}
              onPress={() => {
                onApprove(order.id);
                onClose();
              }}
              disabled={busy}
              accessibilityRole="button"
            >
              <Feather name="check" size={16} color={colors.white} />
              <Text style={styles.btnText} numberOfLines={1}>
                {busy ? 'Working…' : 'Approve'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
});

/* ---------- One order card ---------- */

interface CardProps {
  order: StaffOrder;
  now: number;
  busy: boolean;
  onInspectReceipt: (order: StaffOrder) => void;
  onApprove: (id: string) => void;
  onAskReject: (order: StaffOrder) => void;
  onStartCounter: (id: string) => void;
  onReady: (id: string) => void;
  onHandOver: (id: string) => void;
}

const OrderCardStaff = memo(function OrderCardStaff({
  order,
  now,
  busy,
  onInspectReceipt,
  onApprove,
  onAskReject,
  onStartCounter,
  onReady,
  onHandOver,
}: CardProps) {
  const isCounter = order.paymentMethod === 'counter';
  const dist = distanceLabel(order);
  const hasReceipt = Boolean(order.paymentReceiptUrl);

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <View style={styles.codeRow}>
            <Text style={styles.code} numberOfLines={1}>
              {orderCode(order.id)}
            </Text>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.ago} numberOfLines={1}>
              {timeAgo(order.createdAt, now)}
            </Text>
          </View>
          <Text style={styles.customer} numberOfLines={1} ellipsizeMode="tail">
            {order.customerName}
          </Text>
        </View>
        <Text style={styles.total} numberOfLines={1}>
          ₱{order.total.toFixed(2)}
        </Text>
      </View>

      <View style={styles.badgeRow}>
        <View style={[styles.badge, isCounter && styles.badgeCounter]}>
          <Text style={[styles.badgeText, isCounter && styles.badgeTextCounter]} numberOfLines={1}>
            {PAYMENT_LABEL[order.paymentMethod]} • {order.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
          </Text>
        </View>
        {dist && (
          <View style={[styles.badge, order.insideZone && styles.badgeHere]}>
            <Feather
              name="map-pin"
              size={10}
              color={order.insideZone ? colors.brandDark : colors.muted}
            />
            <Text style={[styles.badgeText, order.insideZone && styles.badgeTextHere]} numberOfLines={1}>
              {dist}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.items}>
        {order.items.map((i) => (
          <View key={i.cartId} style={styles.itemLine}>
            <Text style={styles.itemQty}>{i.quantity}×</Text>
            <Text style={styles.itemName}>{i.drink.name}</Text>
          </View>
        ))}
      </View>

      {order.status === 'pending' && !isCounter && (
        <View style={styles.verifyBox}>
          <Pressable
            style={({ pressed }) => [styles.receiptRow, pressed && styles.dim]}
            onPress={() => onInspectReceipt(order)}
            disabled={!hasReceipt}
            accessibilityRole="button"
            accessibilityLabel="Inspect payment receipt screenshot"
          >
            {hasReceipt ? (
              <Image
                source={{ uri: order.paymentReceiptUrl! }}
                style={styles.receiptThumb}
                contentFit="cover"
                cachePolicy="memory-disk"
                onError={(e) => {
                  console.error('[RECEIPT THUMB ERROR]', order.paymentReceiptUrl, e.error);
                }}
              />
            ) : (
              <View style={[styles.receiptThumb, styles.receiptThumbEmpty]}>
                <Feather name="image" size={16} color={colors.mutedLight} />
              </View>
            )}
            <View style={styles.receiptMeta}>
              <Text style={styles.receiptTitle} numberOfLines={1}>
                {hasReceipt ? 'Inspect receipt' : 'No receipt uploaded'}
              </Text>
              <Text style={styles.receiptSub} numberOfLines={1} ellipsizeMode="tail">
                Verify ₱{order.total.toFixed(2)} • {PAYMENT_LABEL[order.paymentMethod]}
              </Text>
            </View>
            {hasReceipt && (
              <View style={styles.zoomBadge}>
                <Feather name="maximize-2" size={13} color={colors.brandDark} />
              </View>
            )}
          </Pressable>

          <View style={styles.actionRow}>
            <Pressable
              style={({ pressed }) => [styles.btn, styles.btnDangerSoft, (pressed || busy) && styles.dim]}
              onPress={() => onAskReject(order)}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={styles.btnDangerSoftText} numberOfLines={1}>Reject</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.btn, styles.btnSuccess, styles.btnGrow, (pressed || busy) && styles.dim]}
              onPress={() => onApprove(order.id)}
              disabled={busy}
              accessibilityRole="button"
            >
              <Feather name="check" size={15} color={colors.white} />
              <Text style={styles.btnText} numberOfLines={1}>
                {busy ? 'Working…' : 'Approve'}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {order.status === 'pending' && isCounter && (
        <Pressable
          style={({ pressed }) => [styles.btn, styles.btnPrimary, styles.btnFull, (pressed || busy) && styles.dim]}
          onPress={() => onStartCounter(order.id)}
          disabled={busy}
          accessibilityRole="button"
        >
          <Text style={styles.btnText} numberOfLines={1}>
            {busy ? 'Working…' : 'Start preparing • Counter'}
          </Text>
        </Pressable>
      )}

      {order.status === 'preparing' && (
        <Pressable
          style={({ pressed }) => [styles.btn, styles.btnPrimary, styles.btnFull, (pressed || busy) && styles.dim]}
          onPress={() => onReady(order.id)}
          disabled={busy}
          accessibilityRole="button"
        >
          <Text style={styles.btnText} numberOfLines={1}>
            {busy ? 'Working…' : 'Mark as ready'}
          </Text>
        </Pressable>
      )}

      {order.status === 'ready' && (
        <Pressable
          style={({ pressed }) => [styles.btn, styles.btnSuccess, styles.btnFull, (pressed || busy) && styles.dim]}
          onPress={() => onHandOver(order.id)}
          disabled={busy}
          accessibilityRole="button"
        >
          <Text style={styles.btnText} numberOfLines={1}>
            {busy ? 'Working…' : isCounter ? 'Paid • Hand over' : 'Confirm hand-over'}
          </Text>
        </Pressable>
      )}
    </View>
  );
});

/* ---------- Screen ---------- */

function BaristaTerminalBase() {
  const { profile, signOut } = useAuth();
  const staff = useStaffOrders();
  const now = useMinute();

  const [tab, setTab] = useState<TabKey>('pending');
  const [inspecting, setInspecting] = useState<StaffOrder | null>(null);
  const [rejecting, setRejecting] = useState<StaffOrder | null>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const list = tab === 'history' ? [] : staff[tab];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await staff.refresh();
    setRefreshing(false);
  }, [staff]);

  const { approve, reject, startCounter, setReady, handOver } = staff;
  const confirmReject = useCallback(() => {
    if (rejecting) reject(rejecting.id);
    setRejecting(null);
  }, [rejecting, reject]);

  const renderItem = useCallback(
    ({ item }: { item: StaffOrder }) => (
      <OrderCardStaff
        order={item}
        now={now}
        busy={staff.busyId === item.id}
        onInspectReceipt={setInspecting}
        onApprove={approve}
        onAskReject={setRejecting}
        onStartCounter={startCounter}
        onReady={setReady}
        onHandOver={handOver}
      />
    ),
    [now, staff.busyId, approve, startCounter, setReady, handOver],
  );

  const counts = useMemo(
    () => ({
      pending: staff.pending.length,
      preparing: staff.preparing.length,
      ready: staff.ready.length,
    }),
    [staff.pending.length, staff.preparing.length, staff.ready.length],
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>
            Sweet Brew Terminal
          </Text>
          <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">
            {profile?.fullName} • {profile?.role === 'admin' ? 'Admin' : 'Barista'}
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.signOut, pressed && styles.dim]}
          onPress={() => setConfirmingSignOut(true)}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <Feather name="log-out" size={18} color={colors.danger} />
        </Pressable>
      </View>

      <View style={styles.tabsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setTab(t.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
                  {t.label}
                </Text>
                {t.key !== 'history' && (
                  <View
                    style={[
                      styles.count,
                      active && styles.countActive,
                      counts[t.key] > 0 && t.key === 'pending' && !active && styles.countAlert,
                    ]}
                  >
                    <Text
                      style={[
                        styles.countText,
                        (active || (t.key === 'pending' && counts.pending > 0)) && styles.countTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {counts[t.key]}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {!!staff.error && (
        <Pressable style={styles.errorBox} onPress={staff.dismissError} accessibilityRole="button">
          <Feather name="alert-circle" size={16} color={colors.closedIcon} />
          <Text style={styles.errorText}>{staff.error}</Text>
          <Feather name="x" size={16} color={colors.closedIcon} />
        </Pressable>
      )}

      {tab === 'history' ? (
        <StaffHistoryList />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(o) => o.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name={staff.loading ? 'loader' : 'coffee'} size={32} color={colors.mutedLight} />
              <Text style={styles.emptyText}>{staff.loading ? 'Loading orders…' : EMPTY_TEXT[tab]}</Text>
            </View>
          }
        />
      )}

      <ReceiptModal
        order={inspecting}
        busy={inspecting !== null && staff.busyId === inspecting.id}
        onClose={() => setInspecting(null)}
        onApprove={approve}
        onAskReject={setRejecting}
      />

      <ConfirmDialog
        visible={rejecting !== null}
        title="Reject this payment?"
        message={
          rejecting
            ? `Order ${orderCode(rejecting.id)} will be cancelled and the customer will need to order again.`
            : undefined
        }
        confirmLabel="Reject order"
        destructive
        onCancel={() => setRejecting(null)}
        onConfirm={confirmReject}
      />

      <ConfirmDialog
        visible={confirmingSignOut}
        title="Sign out?"
        message="You will stop receiving new orders on this device."
        confirmLabel="Sign out"
        destructive
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
      />
    </SafeAreaView>
  );
}

export default memo(BaristaTerminalBase);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 2 },
  signOut: {
    flexShrink: 0,
    backgroundColor: colors.card,
    padding: 9,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dim: { opacity: 0.78 },

  /* adaptive tabs */
  tabsWrap: { marginBottom: 10 },
  tabs: {
    flexGrow: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
  },
  tab: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  tabText: { fontSize: 12, fontWeight: '700', color: colors.body },
  tabTextActive: { color: colors.white, fontWeight: '800' },
  count: {
    flexShrink: 0,
    minWidth: 18,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  countActive: { backgroundColor: 'rgba(255,255,255,0.22)' },
  countAlert: { backgroundColor: colors.danger },
  countText: { fontSize: 11, fontWeight: '800', color: colors.muted },
  countTextActive: { color: colors.white },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.closedBg,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  errorText: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.closedText },

  listContent: { paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 },
  empty: { alignItems: 'center', paddingVertical: 56 },
  emptyText: { color: colors.muted, marginTop: 10, fontSize: 14 },

  /* card */
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleWrap: { flex: 1, minWidth: 0 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  code: { fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 0.5, flexShrink: 0 },
  dot: { fontSize: 11, color: colors.mutedLight },
  ago: { fontSize: 11, color: colors.muted, flexShrink: 1 },
  customer: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 2 },
  total: { fontSize: 16, fontWeight: '800', color: colors.brandDark, flexShrink: 0 },

  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    backgroundColor: colors.bg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  badgeCounter: { backgroundColor: colors.header },
  badgeHere: { backgroundColor: colors.brandTint },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.body, flexShrink: 1 },
  badgeTextCounter: { color: colors.accent },
  badgeTextHere: { color: colors.brandDark },

  items: { marginTop: 10, gap: 4 },
  itemLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  itemQty: { fontSize: 13, fontWeight: '800', color: colors.brandDark, minWidth: 22, flexShrink: 0 },
  itemName: { flex: 1, minWidth: 0, fontSize: 13.5, color: colors.ink, lineHeight: 18 },

  /* lightweight receipt verification */
  verifyBox: {
    marginTop: 12,
    backgroundColor: colors.bg,
    padding: 8,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    padding: 8,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  receiptThumb: {
    flexShrink: 0,
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
  },
  receiptThumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptMeta: { flex: 1, minWidth: 0 },
  receiptTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  receiptSub: { fontSize: 11, color: colors.muted, marginTop: 1 },
  zoomBadge: {
    flexShrink: 0,
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.md,
  },
  btnGrow: { flex: 1, minWidth: 0 },
  btnFull: { marginTop: 12 },
  btnPrimary: { backgroundColor: colors.brand },
  btnSuccess: { backgroundColor: '#10B981' },
  btnDangerSoft: {
    backgroundColor: 'rgba(220, 38, 38, 0.10)',
    paddingHorizontal: 16,
  },
  btnDangerSoftText: { color: colors.danger, fontWeight: '800', fontSize: 13, flexShrink: 1 },
  btnDangerModal: {
    backgroundColor: 'rgba(220, 38, 38, 0.9)',
    paddingHorizontal: 16,
  },
  btnText: { color: colors.white, fontWeight: '800', fontSize: 13, flexShrink: 1 },

  /* full-screen receipt modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 12, 0.94)',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  modalHeaderInfo: { flex: 1, minWidth: 0 },
  modalCode: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.72)' },
  modalAmount: { fontSize: 17, fontWeight: '800', color: colors.white, marginTop: 2 },
  modalClose: {
    flexShrink: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImageWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
modalLoader: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalEmpty: { alignItems: 'center', gap: 10 },
  modalEmptyText: { color: colors.mutedLight, fontSize: 14 },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});