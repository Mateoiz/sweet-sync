import React, { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useGeofence } from '../hooks/useGeofence';

type GeofenceValue = ReturnType<typeof useGeofence>;

const GeofenceContext = createContext<GeofenceValue | null>(null);

/**
 * Runs ONE location watch for the whole app. Only components that call
 * useGeofenceContext() re-render on position updates; the rest of the tree
 * is untouched because `children` is the same element each time.
 */
export function GeofenceProvider({ children }: { children: ReactNode }) {
  const value = useGeofence();
  const { start } = value;

  // Begin tracking on launch (asks for location permission the first time)
  useEffect(() => {
    start();
  }, [start]);

  return <GeofenceContext.Provider value={value}>{children}</GeofenceContext.Provider>;
}

export function useGeofenceContext(): GeofenceValue {
  const value = useContext(GeofenceContext);
  if (!value) throw new Error('useGeofenceContext must be used inside <GeofenceProvider>');
  return value;
}