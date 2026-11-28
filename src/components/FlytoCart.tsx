import React, {
  type ComponentRef,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CART_BAR_HEIGHT, NAV_GAP, NAV_HEIGHT, colors, navBottom } from '../theme';

// Instance type of <View>. `useRef<View>` breaks on newer RN typings.
export type ViewRef = ComponentRef<typeof View>;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlyToCartHandle {
  /** `from` is the tapped element's rect in WINDOW coordinates (from measureInWindow). */
  fly: (uri: string, from: Rect) => void;
}

export const FLY_MS = 650;

// Centre of the cart bar's count badge: bar inset (20) + bar padding (16) + badge radius (12).
const TARGET_X = 20 + 16 + 12;
const MAX_FLIGHTS = 6;

interface Flight {
  id: number;
  uri: string;
  size: number;
  sx: number; // start centre, in this overlay's coordinates
  sy: number;
  ty: number; // target centre Y
}

/* ---------- One thumbnail in flight ---------- */

const FlightView = memo(function FlightView({
  flight,
  onDone,
}: {
  flight: Flight;
  onDone: (id: number) => void;
}) {
  const { id, uri, size, sx, sy, ty } = flight;
  const p = useRef(new Animated.Value(0)).current;
  const dx = TARGET_X - sx;
  const dy = ty - sy;

  useEffect(() => {
    Animated.timing(p, {
      toValue: 1,
      duration: FLY_MS,
      easing: Easing.bezier(0.4, 0, 0.6, 1),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onDone(id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Straight line to the badge, plus an upward arc in the middle so it feels tossed.
  const translateX = p.interpolate({ inputRange: [0, 1], outputRange: [0, dx] });
  const lineY = p.interpolate({ inputRange: [0, 1], outputRange: [0, dy] });
  const arcY = p.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, -52, -70, -52, 0],
  });
  const translateY = Animated.add(lineY, arcY);
  const scale = p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] });
  const opacity = p.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] });

  return (
    <Animated.View
      style={[
        styles.flight,
        {
          left: sx - size / 2,
          top: sy - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity,
          transform: [{ translateX }, { translateY }, { scale }],
        },
      ]}
    >
      {!!uri && <Image source={{ uri }} style={StyleSheet.absoluteFill} />}
    </Animated.View>
  );
});

/* ---------- Overlay ---------- */

// Render this ONCE, as the last child of the same container that holds FloatingCartBar,
// so both share one coordinate space.
const FlyToCart = forwardRef<FlyToCartHandle>(function FlyToCart(_, ref) {
  const insets = useSafeAreaInsets();
  const rootRef = useRef<ViewRef>(null);
  const height = useRef(0);
  const nextId = useRef(0);
  const [flights, setFlights] = useState<Flight[]>([]);

  useImperativeHandle(
    ref,
    () => ({
      fly: (uri, from) => {
        // Window coords -> this overlay's coords
        rootRef.current?.measureInWindow((ox, oy) => {
          const flight: Flight = {
            id: nextId.current++,
            uri,
            size: Math.min(Math.max(from.width, 40), 64),
            sx: from.x + from.width / 2 - ox,
            sy: from.y + from.height / 2 - oy,
            ty:
              height.current -
              (navBottom(insets.bottom) + NAV_HEIGHT + NAV_GAP + CART_BAR_HEIGHT / 2),
          };
          setFlights((prev) => [...prev.slice(-(MAX_FLIGHTS - 1)), flight]);
        });
      },
    }),
    [insets.bottom]
  );

  const done = useCallback(
    (id: number) => setFlights((prev) => prev.filter((f) => f.id !== id)),
    []
  );

  return (
    <View
      ref={rootRef}
      collapsable={false}
      pointerEvents="none"
      style={styles.root}
      onLayout={(e) => {
        height.current = e.nativeEvent.layout.height;
      }}
    >
      {flights.map((f) => (
        <FlightView key={f.id} flight={f} onDone={done} />
      ))}
    </View>
  );
});

export default memo(FlyToCart);

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 200,
    elevation: 30, // Android draws by elevation, so stay above the cart bar and navbar
  },
  flight: {
    position: 'absolute',
    overflow: 'hidden',
    backgroundColor: colors.brand,
    borderWidth: 2,
    borderColor: colors.white,
  },
});