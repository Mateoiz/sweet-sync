import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import ArrivalReporter from './src/components/ArrivalReporter';
import FloatingCartBar from './src/components/FloatingCartBar';
import FlyToCart, { type FlyToCartHandle, type Rect } from './src/components/FlytoCart';
import FloatingNavbar from './src/components/FloatingNavbar';
import Header from './src/components/Header';
import * as Location from 'expo-location';
import LocationPromptScreen from './src/components/LocationPromptScreen';
import SplashScreen from './src/components/SplashScreen';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { GeofenceProvider, useGeofenceContext } from './src/context/GeofenceContext';
import { useCart } from './src/hooks/useCart';
import { useOrders } from './src/hooks/useOrders';
import { useLoyalty } from './src/hooks/useLoyalty';
import { useMenu } from './src/hooks/useMenu';
import CartScreen from './src/screens/CartScreen';
import CheckoutScreen from './src/screens/CheckoutScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import MenuScreen from './src/screens/MenuScreen';
import BaristaTerminal from './src/screens/BaristaTerminal';
import ProfileScreen from './src/screens/ProfileScreen';
import { colors } from './src/theme';
import type { PaymentInput, Tab } from './src/types';
import { getStoreStatus, prepMs } from './src/utils/shop';

// Navbar collapses to icons past COLLAPSE_AT and re-expands near the top.
const COLLAPSE_AT = 60;
const EXPAND_AT = 20;

// Folding the header gives the list this much extra room (about the header card's height).
// Collapse only when the list can still scroll after that, or it snaps straight back open.
const FOLD_DISTANCE = 140;
// Ignore scroll events while the fold animation runs (it resizes the list underneath you).
const SETTLE_MS = 350;

/* ---------- Customer Interface ---------- */

function CustomerAppContent() {
  const [tab, setTab] = useState<Tab>('menu');
  const [navCollapsed, setNavCollapsed] = useState(false);
  // The checkout page sits on top of the Cart tab. It is not a tab of its own.
  const [checkingOut, setCheckingOut] = useState(false);
  const [placing, setPlacing] = useState(false);

  const cart = useCart();
  const { user, profile } = useAuth();
  const orders = useOrders(user?.id);
  const menu = useMenu();
  const flyRef = useRef<FlyToCartHandle>(null);
  const handleFly = useCallback((uri: string, from: Rect) => flyRef.current?.fly(uri, from), []);
  const { canOrderPickup } = useGeofenceContext();
  const { points, loading: pointsLoading } = useLoyalty(); // the only call in the app

  /* ---------- Navigation ---------- */

  const collapsedRef = useRef(false);

  const setCollapsed = useCallback((next: boolean) => {
    if (collapsedRef.current === next) return;
    collapsedRef.current = next;
    setNavCollapsed(next);
  }, []);

  const switchTab = useCallback(
    (next: Tab) => {
      setCollapsed(false);
      setCheckingOut(false);
      setTab(next);
    },
    [setCollapsed]
  );

  const goToProfile = useCallback(() => switchTab('profile'), [switchTab]);

  const openCheckout = useCallback(() => setCheckingOut(true), []);
  const closeCheckout = useCallback(() => setCheckingOut(false), []);

  const lastToggle = useRef(0);
  const lastScrollY = useRef(0);

  const handleMenuScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const y = Math.max(0, contentOffset.y);
      const dy = y - lastScrollY.current;
      lastScrollY.current = y;

      const now = Date.now();
      if (now - lastToggle.current < SETTLE_MS) return;

      // Unfold smoothly only when reaching the top or actively pulling up near the top
      if (collapsedRef.current) {
        if (y <= 4 || (y <= EXPAND_AT && dy < -1.5)) {
          lastToggle.current = now;
          setCollapsed(false);
        }
        return;
      }

      // Fold only on a deliberate downward scroll when there is plenty of scrollable room
      const scrollRange = contentSize.height - layoutMeasurement.height;
      if (y > COLLAPSE_AT && dy > 3 && scrollRange > FOLD_DISTANCE + COLLAPSE_AT + 60) {
        lastToggle.current = now;
        setCollapsed(true);
      }
    },
    [setCollapsed]
  );

  /* ---------- Actions ---------- */

  const { items, clear, total } = cart;

  const { place } = orders;
  const placingRef = useRef(false);
  const handleCheckout = useCallback(async (payment: PaymentInput) => {
    // Gate checkout if cart is empty, store is closed, outside the 3-5km pickup ring, or already placing
    if (
      items.length === 0 ||
      !getStoreStatus(Date.now()).open ||
      canOrderPickup !== true ||
      placingRef.current
    ) {
      return;
    }
    placingRef.current = true;
    setPlacing(true);
    try {
      const drinkCount = items.reduce((sum, i) => sum + i.quantity, 0);
      await place(items, total, prepMs(drinkCount), payment);
      clear();
      switchTab('profile'); // also closes the checkout page
    } catch (e) {
      const msg = e instanceof Error ? e.message : (e as { message?: string } | null)?.message ?? '';
      const reused = /duplicate|unique|already/i.test(msg);
      Alert.alert(
        "Couldn't place your order",
        reused
          ? 'That reference number was already used. Check the number on your receipt and try again.'
          : 'Please check your connection and try again.'
      );
    } finally {
      placingRef.current = false;
      setPlacing(false);
    }
  }, [items, total, clear, place, switchTab, canOrderPickup]);

  // Android back button: leave checkout instead of closing the app (but not mid-order)
  useEffect(() => {
    if (!checkingOut) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!placingRef.current) setCheckingOut(false);
      return true;
    });
    return () => sub.remove();
  }, [checkingOut]);

  return (
    <SafeAreaView
      style={[styles.customerSafeArea, tab === 'profile' && !checkingOut && styles.profileSafeArea]}
      edges={['top', 'left', 'right']}
    >
      {!checkingOut && (
        <Header
          hasReadyOrder={orders.hasReady}
          onBellPress={goToProfile}
          visible={tab !== 'profile'}
          points={points}
          pointsLoading={pointsLoading}
          collapsed={navCollapsed}
        />
      )}
      <View style={styles.body}>
        <ArrivalReporter activeOrders={orders.activeOrders} />

        {checkingOut ? (
          <CheckoutScreen
            items={cart.items}
            total={cart.total}
            pointsEarned={cart.pointsEarned}
            isVip={!!profile?.isVip}
            placing={placing}
            onBack={closeCheckout}
            onPlaceOrder={handleCheckout}
          />
        ) : (
          <>
            {tab === 'menu' && (
              <MenuScreen
                activeOrder={orders.activeOrders[0]}
                drinks={menu.items}
                onFly={handleFly}
                cartCount={cart.count}
                onPickDrink={cart.add}
                onViewOrders={goToProfile}
                onScroll={handleMenuScroll}
              />
            )}

            {tab === 'cart' && (
              <CartScreen
                items={cart.items}
                count={cart.count}
                total={cart.total}
                pointsEarned={cart.pointsEarned}
                pickupAllowed={canOrderPickup}
                onChangeQty={cart.changeQty}
                onCheckout={openCheckout}
              />
            )}

            {tab === 'profile' && (
              <ProfileScreen
                activeOrders={orders.activeOrders}
                pastOrders={orders.pastOrders}
                onPickedUp={orders.pickUp}
                points={points}
                pointsLoading={pointsLoading}
              />
            )}

            <FloatingCartBar
              count={cart.count}
              total={cart.total}
              hidden={tab !== 'menu'}
              onPress={() => switchTab('cart')}
            />

            <FloatingNavbar
              active={tab}
              collapsed={navCollapsed}
              cartCount={cart.count}
              hasReadyOrder={orders.hasReady}
              onChange={switchTab}
            />

            <FlyToCart ref={flyRef} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

/* ---------- Root Gate ---------- */

function RootGate() {
  const { session, profile, loading } = useAuth();
  const [showSplash, setShowSplash] = useState(true);
  const [needsLocationPrompt, setNeedsLocationPrompt] = useState<boolean | null>(null);

  React.useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then(({ status }) =>
        setNeedsLocationPrompt(status === Location.PermissionStatus.UNDETERMINED)
      )
      .catch(() => setNeedsLocationPrompt(false));
  }, []);

  return (
    <View style={styles.safeArea}>
      {loading || needsLocationPrompt === null ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : !showSplash && needsLocationPrompt ? (
        <LocationPromptScreen onDone={() => setNeedsLocationPrompt(false)} />
      ) : !session ? (
        <LoginScreen />
      ) : profile?.role === 'barista' || profile?.role === 'admin' ? (
        <BaristaTerminal />
      ) : (
        <GeofenceProvider>
          <CustomerAppContent />
        </GeofenceProvider>
      )}

      {showSplash && (
        <SplashScreen
          ready={!loading && needsLocationPrompt !== null}
          onFinish={() => setShowSplash(false)}
        />
      )}
      <StatusBar style={showSplash || needsLocationPrompt ? 'light' : 'dark'} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootGate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  customerSafeArea: { flex: 1, backgroundColor: colors.header },
  profileSafeArea: { backgroundColor: colors.bg },
  body: { flex: 1, backgroundColor: colors.bg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
});
