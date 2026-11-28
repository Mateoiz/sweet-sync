import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  type SectionListData,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useStaffHistory } from '../hooks/useStaffHistory';
import type { StaffOrder } from '../lib/staff';
import { colors, radius } from '../theme';
import { PAYMENT_LABEL, orderCode } from '../utils/order';
import { formatClock, formatDate } from '../utils/time';

interface DaySection {
  key: string;
  title: string;
  completed: number;
  cancelled: number;
  revenue: number; // completed orders only
  partial: boolean; // older orders for this day may still be on the next page
  data: StaffOrder[];
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

function dayTitle(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  if (sameDay(d, today)) return 'Today';
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';
  return formatDate(ts);
}

// `orders` is newest first, so days come out newest first too
function buildSections(orders: StaffOrder[], hasMore: boolean): DaySection[] {
  const byDay = new Map<string, DaySection>();
  for (const o of orders) {
    const key = new Date(o.createdAt).toDateString();
    let section = byDay.get(key);
    if (!section) {
      section = {
        key,
        title: dayTitle(o.createdAt),
        completed: 0,
        cancelled: 0,
        revenue: 0,
        partial: false,
        data: [],
      };
      byDay.set(key, section);
    }
    section.data.push(o);
    if (o.status === 'completed') {
      section.completed += 1;
      section.revenue += o.total;
    } else {
      section.cancelled += 1;
    }
  }
  const list = Array.from(byDay.values());
  if (hasMore && list.length > 0) list[list.length - 1].partial = true;
  return list;
}

/* ---------- One past order ---------- */

const HistoryRow = memo(function HistoryRow({ order }: { order: StaffOrder }) {
  const cancelled = order.status === 'cancelled';
  const payment =
    order.paymentStatus === 'paid' ? 'Paid' : order.paymentStatus === 'rejected' ? 'Rejected' : 'Unpaid';

  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <View style={styles.rowTitleWrap}>
          <Text style={styles.code}>
            {orderCode(order.id)} • {formatClock(order.createdAt)}
          </Text>
          <Text style={styles.customer} numberOfLines={1}>
            {order.customerName}
          </Text>
        </View>
        <View style={styles.rowRight}>
          <Text style={[styles.total, cancelled && styles.totalCancelled]}>
            ₱ {order.total.toFixed(2)}
          </Text>
          <View style={[styles.chip, cancelled && styles.chipCancelled]}>
            <Text style={[styles.chipText, cancelled && styles.chipTextCancelled]}>
              {cancelled ? 'Cancelled' : 'Completed'}
            </Text>
          </View>
        </View>
      </View>

      <Text style={styles.items} numberOfLines={2}>
        {order.items.map((i) => `${i.quantity}× ${i.drink.name}`).join(', ')}
      </Text>


    </View>
  );
});

/* ---------- List ---------- */

function StaffHistoryListBase() {
  const h = useStaffHistory();
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Search the orders already loaded: customer name, order code or payment reference
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    if (!q) return h.orders;
    return h.orders.filter(
      (o) =>
        o.customerName.toLowerCase().includes(q) ||
        orderCode(o.id).slice(1).toLowerCase().includes(q) ||
        (o.paymentReceiptUrl?.toLowerCase().includes(q) ?? false)
    );
  }, [h.orders, query]);

  const sections = useMemo(() => buildSections(filtered, h.hasMore), [filtered, h.hasMore]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await h.refresh();
    setRefreshing(false);
  }, [h]);

  const renderItem = useCallback(
    ({ item }: { item: StaffOrder }) => <HistoryRow order={item} />,
    []
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<StaffOrder, DaySection> }) => (
      <View style={styles.dayHeader}>
        <View style={styles.dayLeft}>
          <Text style={styles.dayTitle}>{section.title}</Text>
          <Text style={styles.daySub}>
            {section.completed} completed
            {section.cancelled > 0 ? ` • ${section.cancelled} cancelled` : ''}
            {section.partial ? ' (so far)' : ''}
          </Text>
        </View>
        <Text style={styles.dayTotal}>₱ {section.revenue.toFixed(2)}</Text>
      </View>
    ),
    []
  );

  return (
    <View style={styles.root}>
      <View style={styles.searchWrap}>
        <Feather name="search" size={16} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, order code or reference"
          placeholderTextColor={colors.mutedLight}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search order history"
        />
      </View>

      {!!h.error && (
        <View style={styles.errorBox}>
          <Feather name="alert-circle" size={16} color={colors.closedIcon} />
          <Text style={styles.errorText}>{h.error}</Text>
        </View>
      )}

      <SectionList<StaffOrder, DaySection>
        sections={sections}
        keyExtractor={(o) => o.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onEndReached={h.loadMore}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name={h.loading ? 'loader' : 'clock'} size={32} color={colors.mutedLight} />
            <Text style={styles.emptyText}>
              {h.loading
                ? 'Loading history…'
                : query
                ? 'No matching orders in the loaded history.'
                : 'No finished orders yet.'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

export default memo(StaffHistoryListBase);

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginHorizontal: 20,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink, paddingVertical: 0 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.closedBg,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: radius.md,
  },
  errorText: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.closedText },

  content: { paddingHorizontal: 20, paddingBottom: 24, flexGrow: 1 },
  empty: { alignItems: 'center', paddingVertical: 56 },
  emptyText: { color: colors.muted, marginTop: 10, fontSize: 14, textAlign: 'center' },
  footer: { marginTop: 12 },
  footerText: { textAlign: 'center', fontSize: 12, color: colors.mutedLight },

  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 10,
  },
  dayLeft: { flex: 1, minWidth: 0, paddingRight: 12 },
  dayTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  daySub: { fontSize: 12, fontWeight: '600', color: colors.mutedLight, marginTop: 2 },
  dayTotal: { fontSize: 16, fontWeight: '800', color: colors.brandDark },

  row: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  rowTitleWrap: { flex: 1, minWidth: 0, paddingRight: 12 },
  code: { fontSize: 11, fontWeight: '800', color: colors.muted, letterSpacing: 0.6 },
  customer: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 2 },
  rowRight: { alignItems: 'flex-end', gap: 6 },
  total: { fontSize: 15, fontWeight: '800', color: colors.brandDark },
  totalCancelled: { color: colors.mutedLight, textDecorationLine: 'line-through' },
  chip: {
    backgroundColor: colors.brandTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  chipCancelled: { backgroundColor: colors.closedBg },
  chipText: { fontSize: 10, fontWeight: '800', color: colors.brandDark },
  chipTextCancelled: { color: colors.closedText },
  items: { fontSize: 13, color: colors.body, marginTop: 10, lineHeight: 18 },
  payment: { fontSize: 11, fontWeight: '600', color: colors.mutedLight, marginTop: 8 },
});