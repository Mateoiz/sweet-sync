import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SectionList,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import BirthdayBanner from '../components/BirthdayBanner';
import CategoryPills from '../components/CategoryPills';
import DrinkDetailSheet from '../components/DrinkdetailsSheet';
import type { Rect } from '../components/FlytoCart';
import MenuCard from '../components/MenuCard';
import OrderBanner from '../components/OrderBanner';
import { useStoreStatus } from '../hooks/useNow';
import { CART_BAR_HEIGHT, NAV_CLEARANCE, NAV_GAP, colors, radius } from '../theme';
import type { CategoryFilter, Drink, Order } from '../types';
import { OPENS_AT_LABEL, SECTION_TITLES, SUGGESTED_CATEGORY, getDaypart, pointsPerItem } from '../utils/shop';

interface Props {
  activeOrder?: Order;
  drinks: Drink[];
  cartCount: number;
  onPickDrink: (drink: Drink) => void;
  onFly?: (uri: string, from: Rect) => void;
  onViewOrders: () => void;
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

interface ViewableItem {
  section?: { key?: string };
}

interface MenuSection {
  key: CategoryFilter;
  data: Drink[];
}

const LOCK_MS = 900; // ignore the spy while a tap-triggered scroll animates

// Sections follow the order categories first appear in the menu (the table's sort_order),
// so pills and sections always match 1:1 and new categories appear without a code change.
function buildSections(drinks: Drink[]): MenuSection[] {
  const byCategory = new Map<string, Drink[]>();
  for (const d of drinks) {
    const list = byCategory.get(d.category);
    if (list) list.push(d);
    else byCategory.set(d.category, [d]);
  }
  return Array.from(byCategory, ([key, data]) => ({ key, data }));
}

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 40 };

const keyOf = (item: Drink) => item.id;

function MenuScreenBase({
  activeOrder,
  drinks,
  cartCount,
  onPickDrink,
  onFly,
  onViewOrders,
  onScroll,
}: Props) {
  const sections = useMemo(() => buildSections(drinks), [drinks]);
  const pills = useMemo(() => sections.map((s) => s.key), [sections]);
  const counts = useMemo(
    () => Object.fromEntries(sections.map((s) => [s.key, s.data.length])),
    [sections]
  );
  const [active, setActive] = useState<CategoryFilter>(() => pills[0] ?? '');
  const [selected, setSelected] = useState<Drink | null>(null);

  const openDetail = useCallback((drink: Drink) => setSelected(drink), []);
  const closeDetail = useCallback(() => setSelected(null), []);
  const quickAdd = useCallback(
    (drink: Drink, from?: Rect) => {
      onPickDrink(drink);
      if (from) onFly?.(drink.image, from);
    },
    [onPickDrink, onFly]
  );
  const addFromSheet = useCallback(
    (drink: Drink, from?: Rect) => {
      quickAdd(drink, from);
      setSelected(null);
    },
    [quickAdd]
  );
  const { now, status } = useStoreStatus();

  const daypart = getDaypart(now);
  const suggested = SUGGESTED_CATEGORY[daypart];

  const listRef = useRef<SectionList<Drink, MenuSection>>(null);
  const locked = useRef(false);
  const atBottom = useRef(false);
  const targetSection = useRef(0);
  const lockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (lockTimer.current) clearTimeout(lockTimer.current);
    },
    []
  );

  // Must be a stable reference: RN throws if this prop changes between renders.
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewableItem[] }) => {
    if (locked.current || atBottom.current) return;
    const first = viewableItems.find((v) => v.section);
    const key = first?.section?.key as CategoryFilter | undefined;
    if (key) setActive(key);
  }).current;

  const scrollToSection = useCallback((index: number) => {
    listRef.current?.scrollToLocation({
      sectionIndex: index,
      itemIndex: 0,
      viewOffset: 0, // nudge if the section title lands slightly off
      animated: true,
    });
  }, []);

  const selectCategory = useCallback(
    (cat: CategoryFilter) => {
      const index = sections.findIndex((s) => s.key === cat);
      if (index < 0) return;

      setActive(cat);
      targetSection.current = index;
      locked.current = true;
      if (lockTimer.current) clearTimeout(lockTimer.current);
      lockTimer.current = setTimeout(() => {
        locked.current = false;
      }, LOCK_MS);

      scrollToSection(index);
    },
    [scrollToSection, sections]
  );
  // Without getItemLayout, jumping to an unrendered section can fail.
  // Scroll roughly there first, then retry once the items have rendered.
  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      listRef.current
        ?.getScrollResponder()
        ?.scrollTo({ y: info.averageItemLength * info.index, animated: true });
      setTimeout(() => scrollToSection(targetSection.current), 120);
    },
    [scrollToSection]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      onScroll(e); // keep Header/FloatingNavbar collapse working
      const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
      const y = contentOffset.y;

      // Guarantee the first category pill is selected when resting near the very top
      if (y <= 16 && !locked.current) {
        setActive(pills[0]);
        return;
      }

      // A short last section may never become the top-most viewable one
      atBottom.current = y + layoutMeasurement.height >= contentSize.height - 8;
      if (atBottom.current && !locked.current) {
         setActive(pills[pills.length - 1]);
      }
    },
    [onScroll, pills]
  );

  // If the user grabs the list mid-animation, hand control back to the spy
  const onScrollBeginDrag = useCallback(() => {
    locked.current = false;
    if (lockTimer.current) clearTimeout(lockTimer.current);
  }, []);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Drink>) => (
      <MenuCard
        drink={item}
        suggested={item.category === suggested}
        onPress={openDetail}
        onAdd={quickAdd}
      />
    ),
    [suggested, openDetail, quickAdd]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: MenuSection }) => {
      const points = pointsPerItem(section.key);
      return (
        <View
          style={[
            styles.categoryHeader,
            section.key === pills[0] && styles.categoryHeaderFirst,
          ]}
        >
          <View style={styles.categoryLeft}>
            <Text style={styles.categoryTitle}>{section.key}</Text>
            <View style={styles.ptsBadge}>
              <Text style={styles.ptsBadgeText}>+{points} pts each</Text>
            </View>
          </View>
          <Text style={styles.categoryCount}>
            {section.data.length} {section.data.length === 1 ? 'item' : 'items'}
          </Text>
        </View>
      );
    },
    [pills]
  );

  const header = (
    <View>
      <BirthdayBanner />
      {activeOrder && <OrderBanner order={activeOrder} onPress={onViewOrders} />}

      {!status.open && (
        <View style={styles.closed}>
          <Feather name="moon" size={16} color={colors.closedIcon} />
          <Text style={styles.closedText}>
            We're closed right now. You can build your bag, but checkout opens at {OPENS_AT_LABEL}.
          </Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>{SECTION_TITLES[daypart]}</Text>
    </View>
  );

  const empty = (
    <View style={styles.empty}>
      <Feather name="coffee" size={36} color={colors.mutedLight} />
      <Text style={styles.emptyText}>Nothing here yet. Coming soon!</Text>
    </View>
  );

  return (
    <View style={styles.root}>
{sections.length > 0 && (
        <View style={styles.pillsBar}>
          <CategoryPills
categories={pills}
            counts={counts}
            selected={active}
            onSelect={selectCategory}
          />
        </View>
      )}

      <SectionList
        ref={listRef}
        style={styles.list}
        contentContainerStyle={[
          styles.content,
          cartCount > 0 && { paddingBottom: NAV_CLEARANCE + CART_BAR_HEIGHT + NAV_GAP },
        ]}
sections={sections}
        keyExtractor={keyOf}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        bounces={false}
        onScroll={handleScroll}
        onScrollBeginDrag={onScrollBeginDrag}
        scrollEventThrottle={16}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY_CONFIG}
        onScrollToIndexFailed={onScrollToIndexFailed}
        initialNumToRender={6}
        windowSize={7}
      />

      <DrinkDetailSheet drink={selected} onClose={closeDetail} onAdd={addFromSheet} />
    </View>
  );
}

export default memo(MenuScreenBase);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pillsBar: {
    backgroundColor: colors.bg,
    paddingTop: 6,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  list: {
    flex: 1,
    paddingHorizontal: 20,
  },
  content: {
    paddingBottom: NAV_CLEARANCE,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.4,
    marginTop: 18,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 28,
    marginBottom: 12,
  },
  categoryHeaderFirst: {
    marginTop: 20,
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ptsBadge: {
    backgroundColor: colors.brandTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  ptsBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.brandDark,
  },
  categoryTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.muted,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  categoryCount: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedLight,
  },
  closed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.closedBg,
    padding: 12,
    borderRadius: radius.md,
    marginBottom: 4,
  },
  closedText: {
    flex: 1,
    color: colors.closedText,
    fontSize: 12,
    fontWeight: '600',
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