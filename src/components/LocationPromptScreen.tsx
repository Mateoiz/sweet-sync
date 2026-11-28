import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

interface Props {
  onDone: () => void;
}

const BRANCH_PINS = [
  { top: 28, left: 96 },
  { top: 64, left: 54 },
  { top: 82, right: 44 },
  { bottom: 68, left: 42 },
  { bottom: 58, right: 62 },
  { bottom: 26, right: 86 },
] as const;

export default function LocationPromptScreen({ onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [requesting, setRequesting] = useState(false);

  const pulse = useRef(new Animated.Value(0)).current;
  const entrance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [entrance, pulse]);

const handleAllow = async () => {
    if (requesting) return;
    setRequesting(true);

    try {
      // 1. Check current permission state
      let perm = await Location.getForegroundPermissionsAsync();

      // 2. Request permission if not granted yet
      if (!perm.granted) {
        if (perm.canAskAgain) {
          perm = await Location.requestForegroundPermissionsAsync();
        } else {
          // OS blocked the popup because it was denied previously — send them to Settings
          Alert.alert(
            'Enable Location in Settings',
            'Location access was turned off. Please enable it in your device settings to verify your 3 km pickup zone.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }
      }

      if (!perm.granted) {
        onDone(); // User tapped "Don't Allow". That's their choice, so move on.
        return;
      }



      const servicesOn = await Location.hasServicesEnabledAsync();
      if (!servicesOn) {
        Alert.alert(
          'Location Services Disabled',
          'Please turn on Location / GPS in your device settings so we can find your distance to Sweet Brew Malabon.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
        return;
      }


      onDone();
    } catch (err) {
      console.warn('Location activation error:', err);
      onDone();
    } finally {
      setRequesting(false);
    }
  };

  const outerRingScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.06],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 32,
          paddingBottom: Math.max(insets.bottom, 28),
          opacity: entrance,
        },
      ]}
    >
      {/* Center Radar / Map Illustration */}
      <View style={styles.heroWrap}>
        <Animated.View
          style={[styles.ringOuter, { transform: [{ scale: outerRingScale }] }]}
        >
          <View style={styles.ringInner}>
            {/* Stylized Map Circle */}
            <View style={styles.mapCircle}>
              {/* Map Grid Blocks */}
              <View style={[styles.mapBlock, { top: -10, left: 20, width: 90, height: 65 }]} />
              <View style={[styles.mapBlock, { top: 45, right: -15, width: 110, height: 70 }]} />
              <View style={[styles.mapBlock, { bottom: 15, left: 10, width: 95, height: 80 }]} />
              <View style={[styles.mapPark, { top: 68, left: 50, width: 46, height: 34 }]} />
              <View style={[styles.mapPark, { bottom: 52, right: 42, width: 52, height: 36 }]} />

              {/* Map Roads */}
              <View style={[styles.roadMain, { transform: [{ rotate: '-22deg' }] }]} />
              <View style={[styles.roadCross, { transform: [{ rotate: '68deg' }] }]} />
              <View
                style={[
                  styles.roadSecondary,
                  { top: 78, transform: [{ rotate: '12deg' }] },
                ]}
              />
              <View
                style={[
                  styles.roadSecondary,
                  { bottom: 64, transform: [{ rotate: '-18deg' }] },
                ]}
              />

              {/* Mini Store Pins ("SB") */}
              {BRANCH_PINS.map((pos, idx) => (
                <View key={idx} style={[styles.branchPin, pos]}>
                  <Text style={styles.branchPinText}>SB</Text>
                </View>
              ))}

              {/* Center User Avatar Pin */}
              <View style={styles.userHalo}>
                <View style={styles.userBadge}>
                  <Feather name="user" size={20} color={colors.white} />
                </View>
              </View>
            </View>
          </View>
        </Animated.View>
      </View>

      {/* Copy & Actions */}
      <View style={styles.bottomSection}>
        <Text style={styles.headline}>ALLOW TO USE YOUR LOCATION</Text>
        <Text style={styles.subtext}>
          This will help us verify your 3 km pickup zone and alert our Malabon
          baristas right as you arrive!
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.allowBtn,
            pressed && styles.allowBtnPressed,
            requesting && styles.allowBtnDisabled,
          ]}
          onPress={handleAllow}
          disabled={requesting}
          accessibilityRole="button"
        >
          {requesting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.allowBtnText}>ALLOW</Text>
          )}
        </Pressable>

        <Pressable
          style={styles.laterBtn}
          onPress={onDone}
          disabled={requesting}
          hitSlop={12}
          accessibilityRole="button"
        >
          <Text style={styles.laterBtnText}>MAYBE LATER</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.brand, // Warm caramel/coffee backdrop
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 28,
    zIndex: 90,
  },
  heroWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOuter: {
    width: 304,
    height: 304,
    borderRadius: 152,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    width: 266,
    height: 266,
    borderRadius: 133,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapCircle: {
    width: 232,
    height: 232,
    borderRadius: 116,
    backgroundColor: '#F3EFEA',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  mapBlock: {
    position: 'absolute',
    backgroundColor: '#E5DDD3',
    borderRadius: 6,
  },
  mapPark: {
    position: 'absolute',
    backgroundColor: 'rgba(139, 90, 43, 0.18)',
    borderRadius: 6,
  },
  roadMain: {
    position: 'absolute',
    width: 300,
    height: 14,
    backgroundColor: '#FFFFFF',
  },
  roadCross: {
    position: 'absolute',
    width: 300,
    height: 12,
    backgroundColor: '#FFFFFF',
  },
  roadSecondary: {
    position: 'absolute',
    width: 280,
    height: 6,
    backgroundColor: '#FFFFFF',
  },
  branchPin: {
    position: 'absolute',
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: 9,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  branchPinText: {
    fontSize: 7,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: 0.3,
  },
  userHalo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(139, 90, 43, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.header,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSection: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: 12,
  },
  headline: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: 0.8,
    textAlign: 'center',
    marginBottom: 12,
  },
  subtext: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.onHeaderMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
    marginBottom: 32,
  },
  allowBtn: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.header, // Deep espresso button
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  allowBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  allowBtnDisabled: {
    opacity: 0.7,
  },
  allowBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: 1.2,
  },
  laterBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  laterBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.accent, // Warm cream/gold accent
    letterSpacing: 1,
  },
});