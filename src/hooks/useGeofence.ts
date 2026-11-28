import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { GEOFENCE } from '../constants/config';
import { distanceMeters, type Coord } from '../utils/geo';

export type GeofenceStatus = 'idle' | 'starting' | 'watching' | 'denied' | 'error';

export interface GeofenceEvent {
  id: number;
  type: 'enter' | 'exit';
  at: number;
  distance: number;
}

export interface Fix extends Coord {
  accuracy: number | null;
}

const EXIT_BUFFER_M = 20;
const MAX_ACCURACY_M = 75;
const MAX_EVENTS = 20;

export function useGeofence() {
  const [status, setStatus] = useState<GeofenceStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [center, setCenter] = useState<Coord>({
    latitude: GEOFENCE.latitude,
    longitude: GEOFENCE.longitude,
  });
  const [radius, setRadius] = useState<number>(GEOFENCE.radiusM);

  // Hardcoded to fixed pickup zone limit
  const orderRadius = GEOFENCE.orderRadiusM;

  const [inside, setInside] = useState<boolean | null>(null);
  const [events, setEvents] = useState<GeofenceEvent[]>([]);

  const subscription = useRef<Location.LocationSubscription | null>(null);
  const insideRef = useRef<boolean | null>(null);
  const starting = useRef(false);
  const statusRef = useRef<GeofenceStatus>('idle');
  statusRef.current = status;
  const distance = fix ? distanceMeters(fix, center) : null;

  // True only when we have a valid fix and the customer is within the pickup circle
  const canOrderPickup = distance !== null ? distance <= orderRadius : null;

  // Decide inside/outside for the inner arrival zone whenever position, center or radius changes
  useEffect(() => {
    if (!fix || distance === null) return;
    if (fix.accuracy !== null && fix.accuracy > MAX_ACCURACY_M) return;

    const prev = insideRef.current;
    let next: boolean;
    if (prev === null) next = distance <= radius;
    else if (!prev && distance <= radius) next = true;
    else if (prev && distance > radius + EXIT_BUFFER_M) next = false;
    else next = prev;

    if (next === prev) return;
    insideRef.current = next;
    setInside(next);

    if (prev !== null) {
      const at = Date.now();
      setEvents((list) =>
        [{ id: at, type: next ? ('enter' as const) : ('exit' as const), at, distance }, ...list].slice(
          0,
          MAX_EVENTS
        )
      );
    }
  }, [fix, distance, radius]);

  const start = useCallback(async () => {
    if (subscription.current || starting.current) return;
    starting.current = true;
    setStatus('starting');
    setError(null);
    try {
      // Check only. The system dialog is triggered by the ALLOW button in LocationPromptScreen.
      const permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setStatus('denied');
        return;
      }
      subscription.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 },
        (loc) =>
          setFix({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            accuracy: loc.coords.accuracy,
          })
      );
      setStatus('watching');
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      starting.current = false;
    }
  }, []);
  const stop = useCallback(() => {
    subscription.current?.remove();
    subscription.current = null;
    setStatus('idle');
  }, []);
  // Re-check whenever the app returns to the foreground (from Settings or an OS dialog)
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (next) => {
      if (next !== 'active') return;
      try {
        const perm = await Location.getForegroundPermissionsAsync();
         const s = statusRef.current;
        // Only retry when permission was previously missing, never after a failed start
        if (perm.granted && !subscription.current && (s === 'denied' || s === 'idle')) {
          start();
        } else if(!perm.granted && subscription.current) {
          // Permission was revoked while backgrounded
          subscription.current.remove();
          subscription.current = null;
          setFix(null);
          setStatus('denied');
        }
      } catch {
        // Ignore; the next foreground event retries
      }
    });
    return () => sub.remove();
  }, [start]);

  /** Testing shortcut: treat wherever you're standing right now as the store. */
  const setCenterHere = useCallback(() => {
    if (!fix) return;
    setCenter({ latitude: fix.latitude, longitude: fix.longitude });
    insideRef.current = null;
    setInside(null);
    setEvents([]);
  }, [fix]);

  /** Reset store center back to the configured Malabon coordinates. */
  const resetCenter = useCallback(() => {
    setCenter({ latitude: GEOFENCE.latitude, longitude: GEOFENCE.longitude });
    insideRef.current = null;
    setInside(null);
    setEvents([]);
  }, []);

  useEffect(
    () => () => {
      subscription.current?.remove();
    },
    []
  );

  return {
    status,
    error,
    fix,
    center,
    radius,
    setRadius,
    orderRadius,
    distance,
    inside,
    canOrderPickup,
    events,
    start,
    stop,
    setCenterHere,
    resetCenter,
  };
}