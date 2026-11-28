import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { colors } from '../theme';

interface Props {
  /**
   * Set to false while the app is still loading (e.g. checking the saved session).
   * The splash plays its intro, then waits here until this is true before fading out.
   */
  ready?: boolean;
  onFinish: () => void;
}

export default function SplashScreen({ ready = true, onFinish }: Props) {
  const fade = useRef(new Animated.Value(1)).current;
  const titleScale = useRef(new Animated.Value(0.4)).current;
  const titleDrop = useRef(new Animated.Value(-50)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const subOpacity = useRef(new Animated.Value(0)).current;
  const subLift = useRef(new Animated.Value(8)).current;

  const [introDone, setIntroDone] = useState(false);

  // Keep the latest onFinish without restarting animations when the parent re-renders
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  // 1. Intro
  useEffect(() => {
    const intro = Animated.sequence([
      // Bouncy entrance
      Animated.parallel([
        Animated.timing(titleOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.spring(titleScale, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true }),
        Animated.spring(titleDrop, { toValue: 0, friction: 4, tension: 90, useNativeDriver: true }),
      ]),
      // Subtitle fades up
      Animated.parallel([
        Animated.timing(subOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(subLift, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
      Animated.delay(900),
    ]);

    intro.start(({ finished }) => {
      if (finished) setIntroDone(true);
    });
    return () => intro.stop();
  }, [titleOpacity, titleScale, titleDrop, subOpacity, subLift]);

  // 2. Fade out once the intro is done AND the app is ready
  useEffect(() => {
    if (!introDone || !ready) return;
    const out = Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true });
    out.start(({ finished }) => {
      if (finished) finishRef.current();
    });
    return () => out.stop();
  }, [introDone, ready, fade]);

  return (
    <Animated.View style={[styles.container, { opacity: fade }]} pointerEvents="auto">
      <Animated.Text
        style={[
          styles.title,
          { opacity: titleOpacity, transform: [{ translateY: titleDrop }, { scale: titleScale }] },
        ]}
      >
        Sweet Brew
      </Animated.Text>
      <Animated.Text
        style={[styles.sub, { opacity: subOpacity, transform: [{ translateY: subLift }] }]}
      >
        Malabon
      </Animated.Text>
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
    backgroundColor: colors.header,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    elevation: 100,
  },
  title: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.onHeader,
    letterSpacing: -1,
  },
  sub: {
    fontSize: 14,
    fontWeight: '400',
    color: colors.accent,
    letterSpacing: 4,
    marginTop: 6,
  },
});